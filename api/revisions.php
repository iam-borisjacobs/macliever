<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$admin = require_admin_auth();
$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    $section = sanitize_text($_GET['section'] ?? '', 64, false);
    if ($section !== '' && !in_array($section, valid_section_keys(), true)) {
        json_error('Invalid section key.', 422);
    }

    if ($section !== '') {
        $stmt = $pdo->prepare(
            'SELECT id, section_key, saved_by, saved_at FROM content_revisions WHERE section_key = :k ORDER BY id DESC LIMIT 25'
        );
        $stmt->execute([':k' => $section]);
    } else {
        $stmt = $pdo->query(
            'SELECT id, section_key, saved_by, saved_at FROM content_revisions ORDER BY id DESC LIMIT 40'
        );
    }

    json_response(['ok' => true, 'revisions' => $stmt->fetchAll()]);
}

if ($method !== 'POST') {
    json_error('Method not allowed.', 405);
}

require_csrf();
$body = read_json_body();
$revId = (int)($body['revisionId'] ?? 0);
if ($revId <= 0) {
    json_error('Invalid revision ID.', 422);
}

$stmt = $pdo->prepare('SELECT id, section_key, payload_json FROM content_revisions WHERE id = :id');
$stmt->execute([':id' => $revId]);
$rev = $stmt->fetch();
if (!$rev) {
    json_error('Revision not found.', 404);
}

$sectionKey = (string)$rev['section_key'];
if (!in_array($sectionKey, valid_section_keys(), true)) {
    json_error('Invalid section in revision.', 422);
}

$unchanged = false;
$savedAt = null;
$pdo->beginTransaction();
try {
    // Preserve current live content as a revision before rolling back (idempotent if already matching)
    $cur = $pdo->prepare('SELECT payload_json, updated_at FROM site_content WHERE section_key = :k FOR UPDATE');
    $cur->execute([':k' => $sectionKey]);
    $live = $cur->fetch();
    if ($live && (string)$live['payload_json'] === (string)$rev['payload_json']) {
        $unchanged = true;
        $savedAt = (string)$live['updated_at'];
        $pdo->commit();
    } else {
        if ($live && !empty($live['payload_json'])) {
            $ins = $pdo->prepare('INSERT INTO content_revisions (section_key, payload_json, saved_by) VALUES (:k, :p, :u)');
            $ins->execute([':k' => $sectionKey, ':p' => $live['payload_json'], ':u' => $admin['username']]);

            $prune = $pdo->prepare(
                'DELETE FROM content_revisions
                 WHERE section_key = :k AND id NOT IN (
                   SELECT id FROM (
                     SELECT id FROM content_revisions WHERE section_key = :k2 ORDER BY id DESC LIMIT 30
                   ) t
                 )'
            );
            $prune->execute([':k' => $sectionKey, ':k2' => $sectionKey]);
        }

        $upd = $pdo->prepare(
            'INSERT INTO site_content (section_key, payload_json, updated_by)
             VALUES (:k, :p, :u)
             ON DUPLICATE KEY UPDATE payload_json = :p2, updated_by = :u2, updated_at = NOW()'
        );
        $upd->execute([
            ':k' => $sectionKey,
            ':p' => $rev['payload_json'],
            ':u' => $admin['username'],
            ':p2' => $rev['payload_json'],
            ':u2' => $admin['username'],
        ]);

        $tsStmt = $pdo->prepare('SELECT updated_at FROM site_content WHERE section_key = :k');
        $tsStmt->execute([':k' => $sectionKey]);
        $savedAt = (string)($tsStmt->fetchColumn() ?: date('Y-m-d H:i:s'));

        $pdo->commit();
    }
} catch (Throwable) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    json_error('Rollback failed.', 500);
}

if (!$unchanged) {
    log_security_event($pdo, 'content_restored', $admin['username'], "Restored {$sectionKey} from revision #{$revId}");
}

json_response([
    'ok' => true,
    'section' => $sectionKey,
    'unchanged' => $unchanged,
    'savedAt' => $savedAt,
    'data' => json_decode((string)$rev['payload_json'], true),
]);
