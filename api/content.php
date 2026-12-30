<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/defaults.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

/**
 * Recursively merge stored associative array on top of defaults (lists replace cleanly).
 */
function merge_section_defaults(array $defaults, array $stored): array {
    $out = $defaults;
    foreach ($stored as $k => $v) {
        if (
            isset($out[$k]) &&
            is_array($out[$k]) &&
            is_array($v) &&
            !array_is_list($out[$k]) &&
            !array_is_list($v)
        ) {
            $out[$k] = merge_section_defaults($out[$k], $v);
        } else {
            $out[$k] = $v;
        }
    }
    return $out;
}

if ($method === 'GET') {
    $forceFresh = isset($_GET['fresh']) && $_GET['fresh'] === '1';
    $cachePath = content_cache_path();

    // Fast path for public visitors: serve atomic disk snapshot with ETag + 304 (ZERO MySQL connections!)
    if (!$forceFresh && is_file($cachePath) && is_readable($cachePath)) {
        $cachedJson = @file_get_contents($cachePath);
        if (is_string($cachedJson) && $cachedJson !== '') {
            $etag = '"' . md5($cachedJson) . '"';
            send_api_headers(false);
            header('Cache-Control: public, max-age=30, stale-while-revalidate=300');
            header('ETag: ' . $etag);
            header('Vary: Accept-Encoding');
            if (etag_matches($etag)) {
                http_response_code(304);
                exit;
            }
            http_response_code(200);
            echo $cachedJson;
            exit;
        }
    }

    $defaults = get_default_cms_content();
    $merged = $defaults;
    $updatedAt = null;
    $sectionUpdatedAt = [];
    $dbReadOk = false;
    try {
        $pdo = db();
        $stmt = $pdo->query('SELECT section_key, payload_json, updated_at FROM site_content');
        foreach ($stmt->fetchAll() as $row) {
            $k = (string)$row['section_key'];
            if (!isset($defaults[$k])) {
                continue;
            }
            $decoded = json_decode((string)$row['payload_json'], true);
            if (is_array($decoded)) {
                $merged[$k] = merge_section_defaults($defaults[$k], $decoded);
            }
            $rowUpdated = (string)$row['updated_at'];
            $sectionUpdatedAt[$k] = $rowUpdated;
            if ($updatedAt === null || $rowUpdated > $updatedAt) {
                $updatedAt = $rowUpdated;
            }
        }
        $dbReadOk = true;
    } catch (Throwable) {
        // Fallback smoothly to canonical defaults if DB isn't initialized yet
    }

    $outJson = json_encode([
        'ok' => true,
        'updatedAt' => $updatedAt,
        'sectionUpdatedAt' => $sectionUpdatedAt,
        'content' => $merged,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    if ($dbReadOk && is_string($outJson) && $outJson !== '') {
        write_cache_atomic($cachePath, $outJson);
    }

    if ($forceFresh) {
        send_api_headers(true);
        http_response_code(200);
        echo $outJson;
        exit;
    }

    $etag = '"' . md5((string)$outJson) . '"';
    send_api_headers(false);
    header('Cache-Control: public, max-age=30, stale-while-revalidate=300');
    header('ETag: ' . $etag);
    header('Vary: Accept-Encoding');
    if (etag_matches($etag)) {
        http_response_code(304);
        exit;
    }
    http_response_code(200);
    echo $outJson;
    exit;
}

if ($method !== 'POST' && $method !== 'PUT') {
    json_error('Method not allowed.', 405);
}

$admin = require_admin_auth();
require_csrf();
$pdo = db();

$body = read_json_body(2097152);
$sectionKey = sanitize_text($body['section'] ?? '', 64, false);
if (!in_array($sectionKey, valid_section_keys(), true)) {
    json_error('Invalid content section key.', 422);
}
if (!admin_has_permission($admin, section_permission_key($sectionKey))) {
    json_error('Your role does not have permission to edit this section.', 403);
}

if (!isset($body['data']) || !is_array($body['data'])) {
    json_error('Section payload must be a JSON object.', 422);
}

$cleanData = sanitize_cms_value($body['data'], $sectionKey, 0);
$encoded = json_encode($cleanData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($encoded === false) {
    json_error('Failed to encode sanitized content.', 500);
}

$expectedUpdatedAt = sanitize_text($body['expectedUpdatedAt'] ?? '', 32, false);
$forceOverwrite = !empty($body['force']);
$customSummary = sanitize_text($body['changeSummary'] ?? '', 200, false);
$unchanged = false;
$conflictAt = null;
$savedAt = null;

function build_change_summary(?string $prevJson, array $nextData, string $custom = ''): string {
    if ($custom !== '') {
        return $custom;
    }
    $prev = $prevJson ? json_decode($prevJson, true) : null;
    if (!is_array($prev)) {
        return 'Initial section snapshot';
    }
    $changed = [];
    $keys = array_unique(array_merge(array_keys($prev), array_keys($nextData)));
    foreach ($keys as $k) {
        $a = $prev[$k] ?? null;
        $b = $nextData[$k] ?? null;
        if (json_encode($a) !== json_encode($b)) {
            $changed[] = (string)$k;
        }
    }
    if (!$changed) {
        return 'Content updated';
    }
    $shown = array_slice($changed, 0, 4);
    $more = count($changed) > 4 ? (' +' . (count($changed) - 4) . ' more') : '';
    return 'Updated: ' . implode(', ', $shown) . $more;
}

$pdo->beginTransaction();
try {
    // Lock target row for atomic optimistic-concurrency + idempotency check
    $curStmt = $pdo->prepare('SELECT payload_json, updated_at FROM site_content WHERE section_key = :k FOR UPDATE');
    $curStmt->execute([':k' => $sectionKey]);
    $existing = $curStmt->fetch();

    if ($existing && (string)$existing['payload_json'] === $encoded) {
        // Idempotent no-op save: content is identical, avoid creating redundant duplicate revisions
        $unchanged = true;
        $savedAt = (string)$existing['updated_at'];
        $pdo->commit();
    } elseif (
        $existing &&
        $expectedUpdatedAt !== '' &&
        !$forceOverwrite &&
        (string)$existing['updated_at'] !== $expectedUpdatedAt
    ) {
        $conflictAt = (string)$existing['updated_at'];
        $pdo->rollBack();
    } else {
        $summary = build_change_summary($existing['payload_json'] ?? null, $cleanData, $customSummary);
        if ($existing && !empty($existing['payload_json'])) {
            $revIns = $pdo->prepare(
                'INSERT INTO content_revisions (section_key, payload_json, change_summary, saved_by) VALUES (:k, :p, :cs, :u)'
            );
            $revIns->execute([
                ':k' => $sectionKey,
                ':p' => $existing['payload_json'],
                ':cs' => $summary,
                ':u' => $admin['username'],
            ]);

            // Keep the latest 30 revisions per section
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

        $upsert = $pdo->prepare(
            'INSERT INTO site_content (section_key, payload_json, updated_by)
             VALUES (:k, :p, :u)
             ON DUPLICATE KEY UPDATE payload_json = :p2, updated_by = :u2, updated_at = NOW()'
        );
        $upsert->execute([
            ':k' => $sectionKey,
            ':p' => $encoded,
            ':u' => $admin['username'],
            ':p2' => $encoded,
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
    json_error('Failed to save section content.', 500);
}

if ($conflictAt !== null) {
    json_error(
        'This section was updated in another tab or session. Reload the latest version before saving.',
        409,
        ['conflict' => true, 'serverUpdatedAt' => $conflictAt]
    );
}

if (!$unchanged) {
    invalidate_content_cache();
    log_security_event($pdo, 'content_saved', $admin['username'], "Updated section: {$sectionKey}");
}

json_response([
    'ok' => true,
    'section' => $sectionKey,
    'data' => $cleanData,
    'unchanged' => $unchanged,
    'savedAt' => $savedAt,
]);
