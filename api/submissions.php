<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

/**
 * Strict email validation: RFC syntax + fake/disposable/typo blocklist + live DNS MX/A check.
 * Returns [bool $valid, string $errorMessage].
 */
function validate_real_email(string $email): array {
    if ($email === '' || strlen($email) > 254) {
        return [false, 'Please enter a valid email address.'];
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return [false, 'Please enter a valid email address (e.g. name@gmail.com).'];
    }
    if (!preg_match('/^[a-z0-9](?:[a-z0-9._%+\-]{0,62}[a-z0-9])?@(?:[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i', $email)) {
        return [false, 'Please enter a properly formatted email address.'];
    }

    [$local, $domain] = explode('@', strtolower($email), 2);
    if ($local === '' || $domain === '' || str_contains($local, '..') || str_contains($domain, '..')) {
        return [false, 'Please enter a properly formatted email address.'];
    }

    $typoDomains = [
        'gmial.com', 'gmai.com', 'gamil.com', 'gnail.com', 'gmal.com', 'gmail.con', 'gmail.co', 'gmail.cm', 'gmail.om',
        'yaho.com', 'yahoo.con', 'yahoo.co', 'yhoo.com', 'hotmial.com', 'hotmail.con', 'outlok.com', 'outlook.con',
        'iclould.com', 'icloud.con', 'protonmial.com',
    ];
    if (in_array($domain, $typoDomains, true)) {
        return [false, 'That email domain looks misspelled. Please double-check and enter your real email address.'];
    }

    $blockedDomains = [
        'example.com', 'example.org', 'example.net', 'test.com', 'test.org', 'test.net',
        'fake.com', 'fakeemail.com', 'invalid.com', 'domain.com', 'email.com', 'mail.com.test',
        'localhost', 'localhost.localdomain', 'macliever.test', 'asdf.com', 'none.com', 'null.com',
        'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
        '10minutemail.com', '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io',
        'yopmail.com', 'yopmail.fr', 'yopmail.net', 'trashmail.com', 'trashmail.net',
        'sharklasers.com', 'dispostable.com', 'getnada.com', 'nada.email', 'maildrop.cc',
        'throwawaymail.com', 'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'tempail.com',
        'emailondeck.com', 'burnermail.io', 'inboxkitten.com', 'spambog.com', 'mytemp.email',
        'mailnesia.com', 'getairmail.com', 'harakirimail.com', 'tempr.email', 'discard.email',
    ];
    if (in_array($domain, $blockedDomains, true)) {
        return [false, 'Temporary, disposable, or placeholder email addresses are not accepted. Please use your real email.'];
    }

    $tld = substr($domain, (int)strrpos($domain, '.') + 1);
    $blockedTlds = ['test', 'invalid', 'example', 'localhost', 'local', 'con', 'cmo', 'comm'];
    if (in_array($tld, $blockedTlds, true)) {
        return [false, 'Please enter an email address with a valid domain extension (e.g. .com, .org, .ng).'];
    }

    // Verify that the email domain actually has DNS MX or A records (only enforce when DNS itself is reachable)
    if (function_exists('checkdnsrr')) {
        $hasMailDns = @checkdnsrr($domain, 'MX') || @checkdnsrr($domain, 'A');
        if (!$hasMailDns && @checkdnsrr('gmail.com', 'MX')) {
            return [false, 'This email domain could not be verified to receive mail. Please enter a real, active email address.'];
        }
    }

    return [true, ''];
}

// PUBLIC POST: Save Contact Form enquiry, Community Join email, or Dispatch Newsletter subscription (AES-256-GCM encrypted at rest!)
if ($method === 'POST') {
    require_same_origin();
    $body = read_json_body(65536);
    $kind = sanitize_text($body['kind'] ?? '', 20, false);
    if (!in_array($kind, ['contact', 'newsletter', 'community'], true)) {
        json_error('Invalid submission type.', 422);
    }

    // Optional honeypot check
    if (sanitize_text($body['website'] ?? '', 50, false) !== '') {
        json_response(['ok' => true, 'refCode' => 'MCL-000000']);
    }

    $refCode = null;
    if ($kind === 'newsletter') {
        $email = strtolower(sanitize_text($body['email'] ?? '', 191, false));
        [$validEmail, $emailErr] = validate_real_email($email);
        if (!$validEmail) {
            json_error($emailErr, 422);
        }
        $payload = ['email' => $email];
    } elseif ($kind === 'community') {
        $email = strtolower(sanitize_text($body['email'] ?? '', 191, false));
        $channel = sanitize_text($body['channel'] ?? 'Community Channel', 100, false);
        [$validEmail, $emailErr] = validate_real_email($email);
        if (!$validEmail) {
            json_error($emailErr, 422);
        }
        $payload = [
            'email' => $email,
            'channel' => $channel !== '' ? $channel : 'Community Channel',
            'source' => 'Community Popup',
        ];
    } else {
        $name = sanitize_text($body['name'] ?? '', 120, false);
        $email = strtolower(sanitize_text($body['email'] ?? '', 191, false));
        $type = sanitize_text($body['type'] ?? 'General Enquiry', 80, false);
        $venture = sanitize_text($body['venture'] ?? 'MACLIEVER Group', 80, false);
        $org = sanitize_text($body['org'] ?? '', 140, false);
        $message = sanitize_text($body['message'] ?? '', 4000, true);

        if (mb_strlen($name, 'UTF-8') < 2) {
            json_error('Please enter your full name.', 422);
        }
        [$validEmail, $emailErr] = validate_real_email($email);
        if (!$validEmail) {
            json_error($emailErr, 422);
        }
        if (mb_strlen($message, 'UTF-8') < 12) {
            json_error('Please share a brief note (at least 12 characters).', 422);
        }
        $refCode = 'MCL-' . str_pad((string)random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        $payload = [
            'name' => $name,
            'email' => $email,
            'type' => $type,
            'venture' => $venture,
            'org' => $org,
            'message' => $message,
        ];
    }

    $ipHash = client_ip_hash();
    $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $idemKey = get_idempotency_key($body);
    $dedupeHash = ($idemKey !== null)
        ? hash('sha256', 'idem|' . $kind . '|' . $ipHash . '|' . $idemKey)
        : hash('sha256', 'auto|' . $kind . '|' . $ipHash . '|' . $payloadJson . '|' . (int)floor(time() / 300));

    // Per-IP advisory lock prevents concurrent spam floods from bypassing the 10/15m rate limit or duplicating submissions
    $lockName = 'macliever_sub_' . substr($ipHash, 0, 32);
    $lockStmt = $pdo->prepare('SELECT GET_LOCK(:ln, 5)');
    $lockStmt->execute([':ln' => $lockName]);
    if ((int)$lockStmt->fetchColumn() !== 1) {
        json_error('Server is busy processing your request. Please try again in a moment.', 503);
    }

    $rateLimited = false;
    $deduped = false;
    $existingRef = null;

    try {
        // 1. Idempotency check: return existing receipt if duplicate submission/retry
        $dupStmt = $pdo->prepare('SELECT ref_code FROM submissions WHERE dedupe_hash = :dh LIMIT 1');
        $dupStmt->execute([':dh' => $dedupeHash]);
        $dupRow = $dupStmt->fetch();
        if ($dupRow !== false) {
            $deduped = true;
            $existingRef = $dupRow['ref_code'];
        } else {
            // 2. Atomic per-IP rate limit: max 10 distinct submissions per 15 minutes
            $cntStmt = $pdo->prepare(
                'SELECT COUNT(*) FROM submissions WHERE ip_hash = :ip AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)'
            );
            $cntStmt->execute([':ip' => $ipHash]);
            if ((int)$cntStmt->fetchColumn() >= 10) {
                $rateLimited = true;
            } else {
                $enc = encrypt_string($payloadJson);
                $ins = $pdo->prepare(
                    'INSERT INTO submissions (kind, ref_code, payload_enc, enc_iv, enc_tag, ip_hash, dedupe_hash)
                     VALUES (:k, :r, :p, :i, :t, :ip, :dh)'
                );
                $ins->execute([
                    ':k' => $kind,
                    ':r' => $refCode,
                    ':p' => $enc['data'],
                    ':i' => $enc['iv'],
                    ':t' => $enc['tag'],
                    ':ip' => $ipHash,
                    ':dh' => $dedupeHash,
                ]);
            }
        }
    } catch (PDOException $e) {
        // Fallback if UNIQUE constraint caught a rare race on dedupe_hash
        if (($e->errorInfo[1] ?? 0) === 1062) {
            $dupStmt = $pdo->prepare('SELECT ref_code FROM submissions WHERE dedupe_hash = :dh LIMIT 1');
            $dupStmt->execute([':dh' => $dedupeHash]);
            $dupRow = $dupStmt->fetch();
            if ($dupRow !== false) {
                $deduped = true;
                $existingRef = $dupRow['ref_code'];
            } else {
                throw $e;
            }
        } else {
            throw $e;
        }
    } finally {
        $rel = $pdo->prepare('SELECT RELEASE_LOCK(:ln)');
        $rel->execute([':ln' => $lockName]);
    }

    if ($rateLimited) {
        json_error('Too many submissions. Please wait a few minutes before trying again.', 429);
    }

    if ($deduped) {
        json_response([
            'ok' => true,
            'refCode' => $existingRef,
            'deduplicated' => true,
        ], 200);
    }

    json_response([
        'ok' => true,
        'refCode' => $refCode,
        'deduplicated' => false,
    ], 201);
}

// ADMIN-ONLY ENDPOINTS BELOW
$admin = require_permission('inbox');

if ($method === 'GET') {
    $stmt = $pdo->query(
        'SELECT id, kind, ref_code, payload_enc, enc_iv, enc_tag, is_read, is_archived, status, assigned_to, internal_notes, created_at
         FROM submissions
         ORDER BY id DESC
         LIMIT 300'
    );
    $items = [];
    foreach ($stmt->fetchAll() as $row) {
        $plain = decrypt_string((string)$row['payload_enc'], (string)$row['enc_iv'], (string)$row['enc_tag']);
        $data = $plain !== null ? json_decode($plain, true) : null;
        $items[] = [
            'id' => (int)$row['id'],
            'kind' => $row['kind'],
            'refCode' => $row['ref_code'],
            'isRead' => (bool)$row['is_read'],
            'isArchived' => (bool)($row['is_archived'] ?? 0),
            'status' => (string)($row['status'] ?? 'new'),
            'assignedTo' => $row['assigned_to'] ?? '',
            'internalNotes' => $row['internal_notes'] ?? '',
            'createdAt' => $row['created_at'],
            'data' => is_array($data) ? $data : ['error' => 'Unable to decrypt record'],
        ];
    }
    $admins = [];
    try {
        $admins = $pdo->query('SELECT username, COALESCE(display_name, username) AS label, role FROM admin_users WHERE is_active = 1 ORDER BY username ASC')->fetchAll();
    } catch (Throwable) {}
    json_response(['ok' => true, 'submissions' => $items, 'assignees' => $admins]);
}

require_csrf();
$body = read_json_body();

// Support single `id` OR bulk `ids` array
$ids = [];
if (isset($body['ids']) && is_array($body['ids'])) {
    foreach (array_slice($body['ids'], 0, 100) as $rawId) {
        $n = (int)$rawId;
        if ($n > 0) $ids[] = $n;
    }
    $ids = array_values(array_unique($ids));
} else {
    $single = (int)($body['id'] ?? 0);
    if ($single > 0) $ids[] = $single;
}
if (!$ids) {
    json_error('Invalid submission ID.', 422);
}

$placeholders = implode(',', array_fill(0, count($ids), '?'));

if ($method === 'PATCH') {
    $sets = [];
    $params = [];
    if (array_key_exists('isRead', $body)) {
        $sets[] = 'is_read = ?';
        $params[] = !empty($body['isRead']) ? 1 : 0;
    }
    if (array_key_exists('isArchived', $body)) {
        $sets[] = 'is_archived = ?';
        $params[] = !empty($body['isArchived']) ? 1 : 0;
    }
    if (array_key_exists('status', $body)) {
        $st = sanitize_text($body['status'], 24, false);
        if (!in_array($st, ['new', 'reviewed', 'in_progress', 'completed', 'rejected'], true)) {
            json_error('Invalid enquiry status.', 422);
        }
        $sets[] = 'status = ?';
        $params[] = $st;
    }
    if (array_key_exists('assignedTo', $body)) {
        $asg = sanitize_text($body['assignedTo'], 64, false);
        $sets[] = 'assigned_to = ?';
        $params[] = $asg !== '' ? $asg : null;
    }
    if (array_key_exists('internalNotes', $body)) {
        $notes = sanitize_text($body['internalNotes'], 4000, true);
        $sets[] = 'internal_notes = ?';
        $params[] = $notes !== '' ? $notes : null;
    }
    if (!$sets) {
        json_error('No valid fields to update.', 422);
    }
    $sql = 'UPDATE submissions SET ' . implode(', ', $sets) . " WHERE id IN ({$placeholders})";
    $upd = $pdo->prepare($sql);
    $upd->execute(array_merge($params, $ids));
    log_security_event($pdo, 'submission_updated', $admin['username'], 'Updated submission(s): #' . implode(',#', array_slice($ids, 0, 10)));
    json_response(['ok' => true, 'updatedCount' => count($ids)]);
}

if ($method === 'DELETE') {
    $del = $pdo->prepare("DELETE FROM submissions WHERE id IN ({$placeholders})");
    $del->execute($ids);
    log_security_event($pdo, 'submission_deleted', $admin['username'], 'Deleted submission(s): #' . implode(',#', array_slice($ids, 0, 10)));
    json_response(['ok' => true, 'deletedCount' => count($ids)]);
}

json_error('Method not allowed.', 405);
