<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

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

    // Fast-path major verified consumer email providers (avoids slow blocking DNS lookup during traffic bursts!)
    $knownValidDomains = [
        'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'yahoo.fr', 'ymail.com',
        'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'msn.com',
        'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com',
        'aol.com', 'zoho.com', 'gmx.com', 'gmx.net', 'fastmail.com', 'mail.com',
        'macliever.com',
    ];
    if (in_array($domain, $knownValidDomains, true)) {
        return [true, ''];
    }

    // For custom/corporate domains, cache positive DNS MX/A lookups for 24h so burst signups don't block PHP workers
    if (function_exists('checkdnsrr')) {
        $dnsCachePath = CACHE_DIR . DIRECTORY_SEPARATOR . 'dns_ok.json';
        $dnsCache = [];
        $now = time();
        if (is_file($dnsCachePath) && is_readable($dnsCachePath)) {
            $rawCache = @file_get_contents($dnsCachePath);
            $parsedCache = is_string($rawCache) ? json_decode($rawCache, true) : null;
            if (is_array($parsedCache)) {
                $dnsCache = $parsedCache;
                if (isset($dnsCache[$domain]) && (int)$dnsCache[$domain] > $now) {
                    return [true, ''];
                }
            }
        }

        $hasMailDns = @checkdnsrr($domain, 'MX') || @checkdnsrr($domain, 'A');
        if ($hasMailDns) {
            $dnsCache[$domain] = $now + 86400;
            if (count($dnsCache) > 500) {
                $dnsCache = array_filter($dnsCache, static fn($exp) => (int)$exp > $now);
                $dnsCache = array_slice($dnsCache, -500, null, true);
            }
            write_cache_atomic($dnsCachePath, (string)json_encode($dnsCache));
        } elseif (@checkdnsrr('gmail.com', 'MX')) {
            return [false, 'This email domain could not be verified to receive mail. Please enter a real, active email address.'];
        }
    }

    return [true, ''];
}

/**
 * Normalize joined community channel names into a clean, case-insensitively deduplicated ordered list.
 */
function normalize_community_channels(array $data, ?string $extraChannel = null): array {
    $raw = [];
    if (isset($data['channels']) && is_array($data['channels'])) {
        foreach ($data['channels'] as $c) {
            if (is_string($c)) $raw[] = $c;
        }
    }
    if (isset($data['channel']) && is_string($data['channel']) && trim($data['channel']) !== '') {
        foreach (explode(',', $data['channel']) as $part) {
            $raw[] = $part;
        }
    }
    if ($extraChannel !== null && trim($extraChannel) !== '') {
        foreach (explode(',', $extraChannel) as $part) {
            $raw[] = $part;
        }
    }
    $out = [];
    $seen = [];
    foreach ($raw as $item) {
        $clean = sanitize_text($item, 100, false);
        if ($clean === '') continue;
        $key = strtolower($clean);
        if (!isset($seen[$key])) {
            $seen[$key] = true;
            $out[] = $clean;
        }
    }
    return $out ?: ['Community Channel'];
}

function community_email_dedupe_hash(string $email): string {
    return hash('sha256', 'community_email|' . strtolower(trim($email)));
}

function newsletter_email_dedupe_hash(string $email): string {
    return hash('sha256', 'newsletter_email|' . strtolower(trim($email)));
}

/**
 * Merge any legacy duplicate community rows for the same email into one single encrypted record
 * preserving all joined channels, notes, assignee, and workflow status. Safe & idempotent.
 */
function consolidate_duplicate_community_submissions(PDO $pdo, ?string $onlyEmail = null, bool $useLock = true): ?array {
    $lockName = 'macliever_comm_merge';
    if ($useLock) {
        $lk = $pdo->prepare('SELECT GET_LOCK(:ln, 5)');
        $lk->execute([':ln' => $lockName]);
        if ((int)$lk->fetchColumn() !== 1) {
            return null;
        }
    }

    $matchedRow = null;
    try {
        $rows = $pdo->query(
            "SELECT id, ref_code, payload_enc, enc_iv, enc_tag, dedupe_hash, is_read, is_archived, status, assigned_to, internal_notes, created_at
             FROM submissions
             WHERE kind = 'community'
             ORDER BY id ASC"
        )->fetchAll();

        $groups = [];
        foreach ($rows as $row) {
            $plain = decrypt_string((string)$row['payload_enc'], (string)$row['enc_iv'], (string)$row['enc_tag']);
            if ($plain === null) continue;
            $data = json_decode($plain, true);
            if (!is_array($data)) continue;
            $em = strtolower(trim((string)($data['email'] ?? '')));
            if ($em === '') continue;
            if ($onlyEmail !== null && $em !== strtolower(trim($onlyEmail))) continue;
            $row['_data'] = $data;
            $groups[$em][] = $row;
        }

        $statusRank = ['new' => 0, 'reviewed' => 1, 'in_progress' => 2, 'completed' => 3, 'rejected' => 4];

        foreach ($groups as $email => $group) {
            $canonicalHash = community_email_dedupe_hash($email);
            $needsMerge = count($group) > 1
                || ((string)($group[0]['dedupe_hash'] ?? '') !== $canonicalHash)
                || !isset($group[0]['_data']['channels'])
                || !is_array($group[0]['_data']['channels']);

            if (!$needsMerge) {
                if ($onlyEmail !== null) {
                    $matchedRow = $group[0];
                }
                continue;
            }

            // Keep the newest row ID so timeline ordering stays natural, while merging channels chronologically
            $channels = [];
            $seenChan = [];
            $notesList = [];
            $assignedTo = null;
            $bestStatus = 'new';
            $allRead = true;
            $allArchived = true;
            $latestCreatedAt = (string)$group[0]['created_at'];

            foreach ($group as $g) {
                foreach (normalize_community_channels($g['_data']) as $ch) {
                    $k = strtolower($ch);
                    if (!isset($seenChan[$k])) {
                        $seenChan[$k] = true;
                        $channels[] = $ch;
                    }
                }
                $note = trim((string)($g['internal_notes'] ?? ''));
                if ($note !== '' && !in_array($note, $notesList, true)) {
                    $notesList[] = $note;
                }
                if (!empty($g['assigned_to'])) {
                    $assignedTo = (string)$g['assigned_to'];
                }
                $st = (string)($g['status'] ?? 'new');
                if (($statusRank[$st] ?? 0) > ($statusRank[$bestStatus] ?? 0)) {
                    $bestStatus = $st;
                }
                if (empty($g['is_read'])) $allRead = false;
                if (empty($g['is_archived'])) $allArchived = false;
                if ((string)$g['created_at'] > $latestCreatedAt) {
                    $latestCreatedAt = (string)$g['created_at'];
                }
            }

            $keeper = $group[count($group) - 1];
            $dropIds = [];
            for ($i = 0; $i < count($group) - 1; $i++) {
                $dropIds[] = (int)$group[$i]['id'];
            }

            $mergedPayload = [
                'email' => $email,
                'channel' => implode(', ', $channels),
                'channels' => $channels,
                'source' => (string)($keeper['_data']['source'] ?? 'Community Popup'),
            ];
            $enc = encrypt_string(json_encode($mergedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

            $pdo->beginTransaction();
            try {
                // Delete redundant rows first so UNIQUE(dedupe_hash) cannot collide when updating keeper
                if ($dropIds) {
                    $ph = implode(',', array_fill(0, count($dropIds), '?'));
                    $pdo->prepare("DELETE FROM submissions WHERE id IN ({$ph})")->execute($dropIds);
                }
                $upd = $pdo->prepare(
                    'UPDATE submissions
                     SET payload_enc = :p, enc_iv = :i, enc_tag = :t, dedupe_hash = :dh,
                         is_read = :ir, is_archived = :ia, status = :st, assigned_to = :asg,
                         internal_notes = :nt, created_at = :ca
                     WHERE id = :id'
                );
                $upd->execute([
                    ':p' => $enc['data'],
                    ':i' => $enc['iv'],
                    ':t' => $enc['tag'],
                    ':dh' => $canonicalHash,
                    ':ir' => $allRead ? 1 : 0,
                    ':ia' => $allArchived ? 1 : 0,
                    ':st' => $bestStatus,
                    ':asg' => $assignedTo,
                    ':nt' => $notesList ? implode("\n", $notesList) : null,
                    ':ca' => $latestCreatedAt,
                    ':id' => (int)$keeper['id'],
                ]);
                $pdo->commit();

                $keeper['payload_enc'] = $enc['data'];
                $keeper['enc_iv'] = $enc['iv'];
                $keeper['enc_tag'] = $enc['tag'];
                $keeper['dedupe_hash'] = $canonicalHash;
                $keeper['_data'] = $mergedPayload;
                if ($onlyEmail !== null) {
                    $matchedRow = $keeper;
                }
            } catch (Throwable $txErr) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $txErr;
            }
        }
    } finally {
        if ($useLock) {
            $rel = $pdo->prepare('SELECT RELEASE_LOCK(:ln)');
            $rel->execute([':ln' => $lockName]);
        }
    }

    return $matchedRow;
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
        $cleanChannel = $channel !== '' ? $channel : 'Community Channel';
        $payload = [
            'email' => $email,
            'channel' => $cleanChannel,
            'channels' => [$cleanChannel],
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

    // Only open MySQL connection AFTER payload & email validation succeed (zero DB load for invalid/spam requests!)
    $pdo = db();
    $consolidatedFlag = CACHE_DIR . DIRECTORY_SEPARATOR . 'community_consolidated.flag';

    // One-time auto-upgrade of any pre-existing legacy community rows (runs at most ONCE after deploy, never again!)
    if ($kind === 'community' && !is_file($consolidatedFlag)) {
        try {
            consolidate_duplicate_community_submissions($pdo, null, true);
            write_cache_atomic($consolidatedFlag, gmdate('c'));
        } catch (Throwable) {}
    }

    $ipHash = client_ip_hash();
    $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $idemKey = get_idempotency_key($body);
    if ($kind === 'community') {
        // Strictly one record per community email across all channels (now & future)
        $dedupeHash = community_email_dedupe_hash($payload['email']);
    } elseif ($kind === 'newsletter') {
        $dedupeHash = ($idemKey !== null)
            ? hash('sha256', 'idem|' . $kind . '|' . $ipHash . '|' . $idemKey)
            : newsletter_email_dedupe_hash($payload['email']);
    } else {
        $dedupeHash = ($idemKey !== null)
            ? hash('sha256', 'idem|' . $kind . '|' . $ipHash . '|' . $idemKey)
            : hash('sha256', 'auto|' . $kind . '|' . $ipHash . '|' . $payloadJson . '|' . (int)floor(time() / 300));
    }

    // Per-email lock for community (500 concurrent signups run 100% in parallel!) & per-IP lock for contact/newsletter
    $lockName = ($kind === 'community')
        ? 'macliever_comm_' . substr($dedupeHash, 0, 28)
        : 'macliever_sub_' . substr($ipHash, 0, 32);
    $lockStmt = $pdo->prepare('SELECT GET_LOCK(:ln, 5)');
    $lockStmt->execute([':ln' => $lockName]);
    if ((int)$lockStmt->fetchColumn() !== 1) {
        json_error('Server is busy processing your request. Please try again in a moment.', 503);
    }

    $rateLimited = false;
    $deduped = false;
    $mergedChannel = false;
    $joinedChannels = $kind === 'community' ? ($payload['channels'] ?? []) : [];
    $existingRef = null;

    try {
        if ($kind === 'community') {
            // Fast O(1) indexed lookup by canonical email hash (ZERO full-table scan!)
            $dupStmt = $pdo->prepare(
                "SELECT id, ref_code, payload_enc, enc_iv, enc_tag FROM submissions WHERE kind = 'community' AND dedupe_hash = :dh LIMIT 1"
            );
            $dupStmt->execute([':dh' => $dedupeHash]);
            $existing = $dupStmt->fetch();

            if ($existing !== false) {
                $deduped = true;
                $existingRef = $existing['ref_code'];
                $plainOld = decrypt_string((string)$existing['payload_enc'], (string)$existing['enc_iv'], (string)$existing['enc_tag']);
                $oldData = $plainOld !== null ? (json_decode($plainOld, true) ?: []) : [];
                $beforeChannels = normalize_community_channels($oldData);
                $afterChannels = normalize_community_channels($oldData, (string)$payload['channel']);
                $joinedChannels = $afterChannels;

                if (count($afterChannels) > count($beforeChannels) || !isset($oldData['channels'])) {
                    $mergedChannel = count($afterChannels) > count($beforeChannels);
                    $updatedPayload = [
                        'email' => $payload['email'],
                        'channel' => implode(', ', $afterChannels),
                        'channels' => $afterChannels,
                        'source' => (string)($oldData['source'] ?? 'Community Popup'),
                    ];
                    $encUpd = encrypt_string(json_encode($updatedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
                    $upd = $pdo->prepare(
                        'UPDATE submissions
                         SET payload_enc = :p, enc_iv = :i, enc_tag = :t, dedupe_hash = :dh, created_at = CURRENT_TIMESTAMP
                         WHERE id = :id'
                    );
                    $upd->execute([
                        ':p' => $encUpd['data'],
                        ':i' => $encUpd['iv'],
                        ':t' => $encUpd['tag'],
                        ':dh' => $dedupeHash,
                        ':id' => (int)$existing['id'],
                    ]);
                }
            } else {
                // CGNAT & campus-friendly per-IP cap for new unique community emails (40 per 15 min)
                $cntStmt = $pdo->prepare(
                    "SELECT COUNT(*) FROM submissions WHERE ip_hash = :ip AND kind = 'community' AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)"
                );
                $cntStmt->execute([':ip' => $ipHash]);
                if ((int)$cntStmt->fetchColumn() >= 40) {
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
        } else {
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
        $resp = [
            'ok' => true,
            'refCode' => $existingRef,
            'deduplicated' => true,
        ];
        if ($kind === 'community') {
            $resp['merged'] = $mergedChannel;
            $resp['channels'] = $joinedChannels;
        }
        json_response($resp, 200);
    }

    $resp = [
        'ok' => true,
        'refCode' => $refCode,
        'deduplicated' => false,
    ];
    if ($kind === 'community') {
        $resp['channels'] = $joinedChannels;
    }
    json_response($resp, 201);
}

// ADMIN-ONLY ENDPOINTS BELOW
$admin = require_permission('inbox');
$pdo = db();

if ($method === 'GET') {
    // Run one-time consolidation of pre-existing legacy duplicates (or on explicit ?consolidate=1)
    $consolidatedFlag = CACHE_DIR . DIRECTORY_SEPARATOR . 'community_consolidated.flag';
    if (!is_file($consolidatedFlag) || (isset($_GET['consolidate']) && $_GET['consolidate'] === '1')) {
        try {
            consolidate_duplicate_community_submissions($pdo, null, true);
            write_cache_atomic($consolidatedFlag, gmdate('c'));
        } catch (Throwable) {}
    }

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
        if (is_array($data) && $row['kind'] === 'community') {
            $chs = normalize_community_channels($data);
            $data['channels'] = $chs;
            $data['channel'] = implode(', ', $chs);
        }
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
