<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/defaults.php';

start_secure_session();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

/**
 * Check whether an admin account already exists (locks setup permanently once true).
 */
function has_admin_account(PDO $pdo): bool {
    $count = (int)$pdo->query('SELECT COUNT(*) FROM admin_users')->fetchColumn();
    return $count > 0;
}

/**
 * Seed any missing content sections with default MACLIEVER data (never overwrites existing).
 */
function seed_missing_content(PDO $pdo, string $actor): void {
    $defaults = get_default_cms_content();
    $stmt = $pdo->prepare(
        'INSERT IGNORE INTO site_content (section_key, payload_json, updated_by)
         VALUES (:k, :j, :u)'
    );
    foreach ($defaults as $key => $payload) {
        $stmt->execute([
            ':k' => $key,
            ':j' => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ':u' => $actor,
        ]);
    }
}

$pdo = db();

if ($method === 'GET') {
    try {
        $installed = has_admin_account($pdo);
    } catch (Throwable) {
        json_response([
            'ok' => true,
            'installed' => false,
            'tablesReady' => false,
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }
    json_response([
        'ok' => true,
        'installed' => $installed,
        'tablesReady' => true,
        'csrfToken' => $_SESSION['csrf_token'],
    ]);
}

if ($method !== 'POST') {
    json_error('Method not allowed.', 405);
}

require_csrf();

// Hard permanent lock once any admin user exists
try {
    if (has_admin_account($pdo)) {
        log_security_event($pdo, 'setup_blocked', null, 'Attempted setup after installation');
        json_error('Setup is permanently locked because an administrator account already exists.', 403);
    }
} catch (Throwable $e) {
    json_error('Database tables are missing. Please import database/schema.sql in phpMyAdmin first.', 500);
}

$body = read_json_body();
$username = sanitize_text($body['username'] ?? '', 64, false);
$email = strtolower(sanitize_text($body['email'] ?? '', 191, false));
$password = (string)($body['password'] ?? '');
$enable2fa = !empty($body['enable2fa']);

if (!preg_match('/^[A-Za-z0-9._\-]{3,40}$/', $username)) {
    json_error('Username must be 3–40 characters (letters, numbers, ., _, -).', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_error('Please enter a valid administrator email address.', 422);
}
if (
    strlen($password) < 12 ||
    strlen($password) > 128 ||
    !preg_match('/[A-Z]/', $password) ||
    !preg_match('/[a-z]/', $password) ||
    !preg_match('/[0-9]/', $password) ||
    !preg_match('/[^A-Za-z0-9]/', $password)
) {
    json_error('Password must be 12–128 characters with uppercase, lowercase, number, and symbol.', 422);
}

$algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
$hash = password_hash($password, $algo);
if ($hash === false) {
    json_error('Unable to hash password securely.', 500);
}

$totpSecret = null;
$totpEnc = ['data' => null, 'iv' => null, 'tag' => null];
if ($enable2fa) {
    $totpSecret = totp_generate_secret();
    $totpEnc = encrypt_string($totpSecret);
}

// Acquire MySQL advisory lock so concurrent first-run setup calls can NEVER race and create 2 admins
$lockAcquired = (int)$pdo->query("SELECT GET_LOCK('macliever_setup_lock', 5)")->fetchColumn() === 1;
if (!$lockAcquired) {
    json_error('Setup is currently being processed. Please retry shortly.', 409);
}

$alreadyExists = false;
$setupFailed = false;
$adminId = 0;

try {
    $pdo->beginTransaction();
    try {
        $check = $pdo->query('SELECT id FROM admin_users LIMIT 1 FOR UPDATE')->fetch();
        if ($check) {
            $pdo->rollBack();
            $alreadyExists = true;
        } else {
            $ins = $pdo->prepare(
                'INSERT INTO admin_users (username, email, password_hash, totp_secret_enc, totp_iv, totp_tag, totp_enabled, last_login_at, last_login_ip)
                 VALUES (:u, :e, :p, :ts, :ti, :tt, :te, NOW(), :ip)'
            );
            $ins->execute([
                ':u' => $username,
                ':e' => $email,
                ':p' => $hash,
                ':ts' => $totpEnc['data'],
                ':ti' => $totpEnc['iv'],
                ':tt' => $totpEnc['tag'],
                ':te' => $enable2fa ? 1 : 0,
                ':ip' => client_ip(),
            ]);
            $adminId = (int)$pdo->lastInsertId();

            seed_missing_content($pdo, $username);
            $pdo->commit();
        }
    } catch (Throwable) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $setupFailed = true;
    }
} finally {
    $pdo->query("SELECT RELEASE_LOCK('macliever_setup_lock')");
}

if ($alreadyExists) {
    log_security_event($pdo, 'setup_blocked', null, 'Blocked concurrent setup attempt');
    json_error('Administrator account already exists.', 403);
}
if ($setupFailed || $adminId <= 0) {
    json_error('Setup failed while creating admin user.', 500);
}

session_regenerate_id(true);
$_SESSION['admin_id'] = $adminId;
$_SESSION['admin_username'] = $username;
$_SESSION['admin_email'] = $email;
$_SESSION['created_at'] = time();
$_SESSION['last_active'] = time();
$_SESSION['ua_hash'] = hash('sha256', substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255));
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));

log_security_event($pdo, 'admin_setup_complete', $username, $enable2fa ? '2FA enabled' : 'Password auth');

$resp = [
    'ok' => true,
    'admin' => ['id' => $adminId, 'username' => $username, 'email' => $email, 'totpEnabled' => $enable2fa],
    'csrfToken' => $_SESSION['csrf_token'],
];
if ($totpSecret !== null) {
    $issuer = rawurlencode('MACLIEVER Admin');
    $acct = rawurlencode($email);
    $resp['totpSetup'] = [
        'secret' => $totpSecret,
        'otpauthUri' => "otpauth://totp/{$issuer}:{$acct}?secret={$totpSecret}&issuer={$issuer}&digits=6&period=30",
    ];
}
json_response($resp, 201);
