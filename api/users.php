<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$admin = require_permission('users');
$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$validRoles = array_keys(role_definitions());

if ($method === 'GET') {
    $stmt = $pdo->query(
        'SELECT id, username, display_name, email, role, is_active, totp_enabled, failed_attempts, locked_until, last_login_at, last_login_ip, created_at
         FROM admin_users
         ORDER BY id ASC'
    );
    $users = [];
    foreach ($stmt->fetchAll() as $row) {
        $users[] = [
            'id' => (int)$row['id'],
            'username' => $row['username'],
            'displayName' => $row['display_name'] ?: $row['username'],
            'email' => $row['email'],
            'role' => $row['role'] ?: 'super_admin',
            'isActive' => (bool)$row['is_active'],
            'totpEnabled' => (bool)$row['totp_enabled'],
            'failedAttempts' => (int)$row['failed_attempts'],
            'lockedUntil' => $row['locked_until'],
            'lastLoginAt' => $row['last_login_at'],
            'lastLoginIp' => $row['last_login_ip'],
            'createdAt' => $row['created_at'],
        ];
    }
    json_response([
        'ok' => true,
        'users' => $users,
        'roles' => role_definitions(),
    ]);
}

require_csrf();
$body = read_json_body();

// POST: Create a new authorized administrator
if ($method === 'POST') {
    $username = sanitize_text($body['username'] ?? '', 64, false);
    $displayName = sanitize_text($body['displayName'] ?? '', 120, false);
    $email = strtolower(sanitize_text($body['email'] ?? '', 191, false));
    $role = sanitize_text($body['role'] ?? 'content_manager', 32, false);
    $password = (string)($body['password'] ?? '');

    if (!preg_match('/^[A-Za-z0-9._\-]{3,40}$/', $username)) {
        json_error('Username must be 3–40 characters (letters, numbers, ., _, -).', 422);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Please enter a valid administrator email address.', 422);
    }
    if (!in_array($role, $validRoles, true)) {
        json_error('Invalid administrator role selected.', 422);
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
    if (!is_string($hash)) {
        json_error('Unable to hash password securely.', 500);
    }

    try {
        $ins = $pdo->prepare(
            'INSERT INTO admin_users (username, display_name, email, role, is_active, password_hash)
             VALUES (:u, :dn, :e, :r, 1, :p)'
        );
        $ins->execute([
            ':u' => $username,
            ':dn' => $displayName !== '' ? $displayName : $username,
            ':e' => $email,
            ':r' => $role,
            ':p' => $hash,
        ]);
        $newId = (int)$pdo->lastInsertId();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 1062) {
            json_error('An administrator with that username or email already exists.', 409);
        }
        json_error('Failed to create administrator account.', 500);
    }

    log_security_event($pdo, 'admin_user_created', $admin['username'], "Created admin {$username} ({$role})");
    json_response(['ok' => true, 'id' => $newId], 201);
}

// Helper: count other active Super Admins before demoting/deactivating/deleting
function other_active_super_admins(PDO $pdo, int $excludeId): int {
    $st = $pdo->prepare("SELECT COUNT(*) FROM admin_users WHERE role = 'super_admin' AND is_active = 1 AND id != :id");
    $st->execute([':id' => $excludeId]);
    return (int)$st->fetchColumn();
}

$targetId = (int)($body['id'] ?? 0);
if ($targetId <= 0) {
    json_error('Invalid administrator ID.', 422);
}

$tStmt = $pdo->prepare('SELECT id, username, role, is_active FROM admin_users WHERE id = :id LIMIT 1');
$tStmt->execute([':id' => $targetId]);
$target = $tStmt->fetch();
if (!$target) {
    json_error('Administrator account not found.', 404);
}

// PATCH: Update role, display name, active status, unlock, or reset password
if ($method === 'PATCH') {
    $sets = [];
    $params = [':id' => $targetId];

    if (array_key_exists('displayName', $body)) {
        $dn = sanitize_text($body['displayName'], 120, false);
        $sets[] = 'display_name = :dn';
        $params[':dn'] = $dn !== '' ? $dn : $target['username'];
    }
    if (array_key_exists('role', $body)) {
        $newRole = sanitize_text($body['role'], 32, false);
        if (!in_array($newRole, $validRoles, true)) {
            json_error('Invalid administrator role.', 422);
        }
        if ($target['role'] === 'super_admin' && $newRole !== 'super_admin' && other_active_super_admins($pdo, $targetId) < 1) {
            json_error('Cannot demote the last active Super Admin.', 422);
        }
        $sets[] = 'role = :r';
        $params[':r'] = $newRole;
    }
    if (array_key_exists('isActive', $body)) {
        $active = !empty($body['isActive']) ? 1 : 0;
        if ($active === 0 && $targetId === (int)$admin['id']) {
            json_error('You cannot deactivate your own active session.', 422);
        }
        if ($active === 0 && $target['role'] === 'super_admin' && other_active_super_admins($pdo, $targetId) < 1) {
            json_error('Cannot deactivate the last active Super Admin.', 422);
        }
        $sets[] = 'is_active = :act';
        $params[':act'] = $active;
    }
    if (!empty($body['unlock'])) {
        $sets[] = 'failed_attempts = 0';
        $sets[] = 'locked_until = NULL';
    }
    if (!empty($body['newPassword'])) {
        $pw = (string)$body['newPassword'];
        if (
            strlen($pw) < 12 ||
            strlen($pw) > 128 ||
            !preg_match('/[A-Z]/', $pw) ||
            !preg_match('/[a-z]/', $pw) ||
            !preg_match('/[0-9]/', $pw) ||
            !preg_match('/[^A-Za-z0-9]/', $pw)
        ) {
            json_error('Reset password must be 12–128 characters with uppercase, lowercase, number, and symbol.', 422);
        }
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        $sets[] = 'password_hash = :ph';
        $params[':ph'] = password_hash($pw, $algo);
    }

    if (!$sets) {
        json_error('No valid fields to update.', 422);
    }

    $upd = $pdo->prepare('UPDATE admin_users SET ' . implode(', ', $sets) . ' WHERE id = :id');
    $upd->execute($params);
    log_security_event($pdo, 'admin_user_updated', $admin['username'], "Updated admin {$target['username']}");
    json_response(['ok' => true]);
}

// DELETE: Remove an admin user
if ($method === 'DELETE') {
    if ($targetId === (int)$admin['id']) {
        json_error('You cannot delete your own account.', 422);
    }
    if ($target['role'] === 'super_admin' && other_active_super_admins($pdo, $targetId) < 1) {
        json_error('Cannot delete the last active Super Admin.', 422);
    }
    $del = $pdo->prepare('DELETE FROM admin_users WHERE id = :id');
    $del->execute([':id' => $targetId]);
    log_security_event($pdo, 'admin_user_deleted', $admin['username'], "Removed admin {$target['username']}");
    json_response(['ok' => true]);
}

json_error('Method not allowed.', 405);
