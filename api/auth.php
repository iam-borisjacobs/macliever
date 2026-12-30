<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

start_secure_session();
$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = sanitize_text($_GET['action'] ?? '', 32, false);

// GET /api/auth.php -> session status + security audit logs if logged in
if ($method === 'GET') {
    try {
        $installed = ((int)$pdo->query('SELECT COUNT(*) FROM admin_users')->fetchColumn()) > 0;
    } catch (Throwable) {
        json_response([
            'ok' => true,
            'installed' => false,
            'tablesReady' => false,
            'authenticated' => false,
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }
    if (empty($_SESSION['admin_id'])) {
        json_response([
            'ok' => true,
            'installed' => $installed,
            'tablesReady' => true,
            'authenticated' => false,
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }
    $stmt = $pdo->prepare('SELECT id, username, display_name, email, role, is_active, totp_enabled, last_login_at, last_login_ip FROM admin_users WHERE id = :id');
    $stmt->execute([':id' => (int)$_SESSION['admin_id']]);
    $user = $stmt->fetch();
    if (!$user || (int)($user['is_active'] ?? 1) !== 1) {
        destroy_admin_session();
        start_secure_session();
        json_response(['ok' => true, 'installed' => $installed, 'authenticated' => false, 'csrfToken' => $_SESSION['csrf_token']]);
    }

    $role = (string)($user['role'] ?: 'super_admin');
    $perms = role_permissions($role);

    $logs = [];
    if ($action === 'logs') {
        if (!in_array('*', $perms, true) && !in_array('activity', $perms, true)) {
            json_error('You do not have permission to view activity logs.', 403);
        }
        $limit = max(10, min(200, (int)($_GET['limit'] ?? 80)));
        $eventFilter = sanitize_text($_GET['event'] ?? '', 64, false);
        $actorFilter = sanitize_text($_GET['actor'] ?? '', 64, false);
        $where = [];
        $params = [];
        if ($eventFilter !== '') {
            $where[] = 'event_type = :ev';
            $params[':ev'] = $eventFilter;
        }
        if ($actorFilter !== '') {
            $where[] = 'actor = :ac';
            $params[':ac'] = $actorFilter;
        }
        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
        $lStmt = $pdo->prepare("SELECT id, event_type, actor, ip_address, details, created_at FROM security_logs {$whereSql} ORDER BY id DESC LIMIT {$limit}");
        $lStmt->execute($params);
        $logs = $lStmt->fetchAll();
    }

    json_response([
        'ok' => true,
        'installed' => $installed,
        'authenticated' => true,
        'csrfToken' => $_SESSION['csrf_token'],
        'roles' => role_definitions(),
        'admin' => [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'displayName' => $user['display_name'] ?: $user['username'],
            'email' => $user['email'],
            'role' => $role,
            'permissions' => $perms,
            'totpEnabled' => (bool)$user['totp_enabled'],
            'lastLoginAt' => $user['last_login_at'],
            'lastLoginIp' => $user['last_login_ip'],
        ],
        'logs' => $logs,
    ]);
}

if ($method !== 'POST') {
    json_error('Method not allowed.', 405);
}

require_csrf();
$body = read_json_body();
$act = sanitize_text($body['action'] ?? $action, 32, false);

/**
 * Atomically record a failed account credential/2FA attempt without TOCTOU race conditions.
 */
function record_failed_account_attempt(PDO $pdo, int $userId, int $maxAttempts = 5, int $lockMinutes = 15): void {
    $lockSec = max(60, $lockMinutes * 60);
    $upd = $pdo->prepare(
        'UPDATE admin_users
         SET
           locked_until = IF(
             IF(locked_until IS NOT NULL AND locked_until <= NOW(), 1, failed_attempts + 1) >= :max1,
             DATE_ADD(NOW(), INTERVAL :lockSec SECOND),
             IF(locked_until IS NOT NULL AND locked_until <= NOW(), NULL, locked_until)
           ),
           failed_attempts = IF(locked_until IS NOT NULL AND locked_until <= NOW(), 1, failed_attempts + 1)
         WHERE id = :id'
    );
    $upd->execute([
        ':max1' => max(1, $maxAttempts),
        ':lockSec' => $lockSec,
        ':id' => $userId,
    ]);
}

// 1. LOGIN
if ($act === 'login') {
    check_ip_rate_limit($pdo, 6, 15);

    $identifier = sanitize_text($body['identifier'] ?? '', 191, false);
    $password = (string)($body['password'] ?? '');
    $totpCode = sanitize_text($body['totpCode'] ?? '', 12, false);

    if ($identifier === '' || $password === '') {
        json_error('Username/email and password are required.', 422);
    }
    // Prevent password-hashing CPU DoS with oversized passwords
    if (strlen($password) > 1024) {
        record_failed_ip_attempt($pdo, 6, 15);
        json_error('Invalid credentials.', 401);
    }

    $stmt = $pdo->prepare(
        'SELECT id, username, display_name, email, role, is_active, password_hash, totp_secret_enc, totp_iv, totp_tag, totp_enabled, last_totp_slice,
                failed_attempts, TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS lock_remaining_sec
         FROM admin_users
         WHERE username = :id1 OR email = :id2
         LIMIT 1'
    );
    $stmt->execute([':id1' => $identifier, ':id2' => strtolower($identifier)]);
    $user = $stmt->fetch();

    // Always run real password_verify (against dummy hash if user missing) to eliminate timing side-channels
    $hashToCheck = $user ? (string)$user['password_hash'] : dummy_password_hash();
    $passMatches = password_verify($password, $hashToCheck);
    $validPass = $user && $passMatches;

    if (!$validPass) {
        record_failed_ip_attempt($pdo, 6, 15);
        if ($user) {
            record_failed_account_attempt($pdo, (int)$user['id'], 5, 15);
        }
        log_security_event($pdo, 'login_failed', $identifier, 'Invalid credentials');
        usleep(random_int(150000, 350000));
        json_error('Invalid credentials.', 401);
    }

    if ((int)($user['is_active'] ?? 1) !== 1) {
        log_security_event($pdo, 'login_disabled_attempt', (string)$user['username'], 'Deactivated admin attempted login');
        json_error('This administrator account has been deactivated. Contact a Super Admin.', 403);
    }

    // Account lock checked AFTER password match so attackers cannot probe locked accounts with wrong guesses
    $lockRemaining = $user['lock_remaining_sec'] !== null ? (int)$user['lock_remaining_sec'] : 0;
    if ($lockRemaining > 0) {
        $mins = max(1, (int)ceil($lockRemaining / 60));
        log_security_event($pdo, 'login_locked_attempt', (string)$user['username'], 'Attempt during active lockout');
        json_error("Account temporarily locked due to failed attempts. Try again in {$mins} minute(s).", 429);
    }

    // Verify TOTP 2FA if enabled (with atomic single-use slice claim to prevent replay attacks)
    if ((int)$user['totp_enabled'] === 1) {
        if ($totpCode === '') {
            json_response(['ok' => false, 'requires2fa' => true, 'error' => 'Enter the 6-digit code from your authenticator app.'], 401);
        }
        $secret = decrypt_string((string)$user['totp_secret_enc'], (string)$user['totp_iv'], (string)$user['totp_tag']);
        $matchedSlice = ($secret !== null) ? totp_match_slice($secret, $totpCode, 1) : null;
        if ($matchedSlice === null) {
            record_failed_ip_attempt($pdo, 6, 15);
            record_failed_account_attempt($pdo, (int)$user['id'], 5, 15);
            log_security_event($pdo, 'login_2fa_failed', (string)$user['username'], 'Invalid TOTP code');
            json_error('Invalid 2FA verification code.', 401, ['requires2fa' => true]);
        }

        // Atomically burn the matched 30s TOTP time slice so the same code cannot be replayed
        $burn = $pdo->prepare(
            'UPDATE admin_users
             SET last_totp_slice = :s1
             WHERE id = :id AND (last_totp_slice IS NULL OR last_totp_slice < :s2)'
        );
        $burn->execute([':s1' => $matchedSlice, ':s2' => $matchedSlice, ':id' => (int)$user['id']]);
        if ($burn->rowCount() !== 1) {
            record_failed_ip_attempt($pdo, 6, 15);
            log_security_event($pdo, 'login_2fa_replay', (string)$user['username'], 'Blocked replayed TOTP code');
            json_error('This 2FA code was already used. Wait for the next 6-digit code.', 401, ['requires2fa' => true]);
        }
    }

    // Transparently upgrade hash if PHP prefers a stronger algorithm/cost
    $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
    $rehashSql = '';
    $updParams = [':ip' => client_ip(), ':id' => (int)$user['id']];
    if (password_needs_rehash((string)$user['password_hash'], $algo)) {
        $newHash = password_hash($password, $algo);
        if (is_string($newHash)) {
            $rehashSql = ', password_hash = :ph';
            $updParams[':ph'] = $newHash;
        }
    }

    // Success: reset failure counters, regenerate session ID + CSRF token
    clear_ip_rate_limit($pdo);
    $upd = $pdo->prepare(
        "UPDATE admin_users
         SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = :ip{$rehashSql}
         WHERE id = :id"
    );
    $upd->execute($updParams);

    $role = (string)($user['role'] ?: 'super_admin');
    $displayName = (string)($user['display_name'] ?: $user['username']);
    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int)$user['id'];
    $_SESSION['admin_username'] = (string)$user['username'];
    $_SESSION['admin_display_name'] = $displayName;
    $_SESSION['admin_email'] = (string)$user['email'];
    $_SESSION['admin_role'] = $role;
    $_SESSION['created_at'] = time();
    $_SESSION['last_active'] = time();
    $_SESSION['ua_hash'] = hash('sha256', substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255));
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    log_security_event($pdo, 'login_success', (string)$user['username'], "Authenticated session started ({$role})");

    json_response([
        'ok' => true,
        'csrfToken' => $_SESSION['csrf_token'],
        'roles' => role_definitions(),
        'admin' => [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'displayName' => $displayName,
            'email' => $user['email'],
            'role' => $role,
            'permissions' => role_permissions($role),
            'totpEnabled' => (bool)$user['totp_enabled'],
        ],
    ]);
}

// 2. LOGOUT (issue fresh anonymous CSRF token so user can sign back in without page reload)
if ($act === 'logout') {
    $actor = $_SESSION['admin_username'] ?? null;
    destroy_admin_session();
    start_secure_session();
    log_security_event($pdo, 'logout', $actor, 'Session ended');
    json_response(['ok' => true, 'csrfToken' => $_SESSION['csrf_token']]);
}

// All actions below require active admin authentication
$admin = require_admin_auth();

// 3. CHANGE PASSWORD
if ($act === 'change_password') {
    check_ip_rate_limit($pdo, 6, 15);
    $current = (string)($body['currentPassword'] ?? '');
    $next = (string)($body['newPassword'] ?? '');

    if (strlen($current) > 1024 || strlen($next) > 128) {
        json_error('Password length exceeds allowed maximum (128 characters).', 422);
    }

    $stmt = $pdo->prepare('SELECT password_hash FROM admin_users WHERE id = :id');
    $stmt->execute([':id' => $admin['id']]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($current, (string)$row['password_hash'])) {
        record_failed_ip_attempt($pdo, 6, 15);
        log_security_event($pdo, 'password_change_failed', $admin['username'], 'Wrong current password');
        json_error('Current password is incorrect.', 401);
    }
    if (
        strlen($next) < 12 ||
        !preg_match('/[A-Z]/', $next) ||
        !preg_match('/[a-z]/', $next) ||
        !preg_match('/[0-9]/', $next) ||
        !preg_match('/[^A-Za-z0-9]/', $next)
    ) {
        json_error('New password must be 12–128 characters with uppercase, lowercase, number, and symbol.', 422);
    }

    $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
    $newHash = password_hash($next, $algo);
    $upd = $pdo->prepare('UPDATE admin_users SET password_hash = :h WHERE id = :id');
    $upd->execute([':h' => $newHash, ':id' => $admin['id']]);
    clear_ip_rate_limit($pdo);
    session_regenerate_id(true);
    $_SESSION['created_at'] = time();
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    log_security_event($pdo, 'password_changed', $admin['username'], 'Password rotated');
    json_response(['ok' => true, 'csrfToken' => $_SESSION['csrf_token']]);
}

// 4. GENERATE / ENABLE / DISABLE 2FA
if ($act === 'totp_init') {
    $secret = totp_generate_secret();
    $_SESSION['pending_totp_secret'] = $secret;
    $issuer = rawurlencode('MACLIEVER Admin');
    $acct = rawurlencode($admin['email']);
    json_response([
        'ok' => true,
        'secret' => $secret,
        'otpauthUri' => "otpauth://totp/{$issuer}:{$acct}?secret={$secret}&issuer={$issuer}&digits=6&period=30",
    ]);
}

if ($act === 'totp_confirm') {
    check_ip_rate_limit($pdo, 6, 15);
    $code = sanitize_text($body['code'] ?? '', 12, false);
    $secret = (string)($_SESSION['pending_totp_secret'] ?? '');
    $matchedSlice = ($secret !== '') ? totp_match_slice($secret, $code, 1) : null;
    if ($matchedSlice === null) {
        record_failed_ip_attempt($pdo, 6, 15);
        json_error('Invalid 6-digit code. Scan or enter the secret key and try again.', 422);
    }
    $enc = encrypt_string($secret);
    $upd = $pdo->prepare(
        'UPDATE admin_users SET totp_secret_enc = :s, totp_iv = :i, totp_tag = :t, totp_enabled = 1, last_totp_slice = :sl WHERE id = :id'
    );
    $upd->execute([':s' => $enc['data'], ':i' => $enc['iv'], ':t' => $enc['tag'], ':sl' => $matchedSlice, ':id' => $admin['id']]);
    unset($_SESSION['pending_totp_secret']);
    clear_ip_rate_limit($pdo);
    log_security_event($pdo, 'totp_enabled', $admin['username'], '2FA activated');
    json_response(['ok' => true, 'totpEnabled' => true]);
}

if ($act === 'totp_disable') {
    check_ip_rate_limit($pdo, 6, 15);
    $password = (string)($body['password'] ?? '');
    if (strlen($password) > 1024) {
        record_failed_ip_attempt($pdo, 6, 15);
        json_error('Password confirmation failed.', 401);
    }
    $stmt = $pdo->prepare('SELECT password_hash FROM admin_users WHERE id = :id');
    $stmt->execute([':id' => $admin['id']]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($password, (string)$row['password_hash'])) {
        record_failed_ip_attempt($pdo, 6, 15);
        json_error('Password confirmation failed.', 401);
    }
    $upd = $pdo->prepare('UPDATE admin_users SET totp_secret_enc = NULL, totp_iv = NULL, totp_tag = NULL, totp_enabled = 0, last_totp_slice = NULL WHERE id = :id');
    $upd->execute([':id' => $admin['id']]);
    clear_ip_rate_limit($pdo);
    log_security_event($pdo, 'totp_disabled', $admin['username'], '2FA disabled');
    json_response(['ok' => true, 'totpEnabled' => false]);
}

json_error('Unknown authentication action.', 400);
