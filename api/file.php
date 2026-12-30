<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$id = sanitize_text($_GET['id'] ?? '', 32, false);
if (!preg_match('/^[0-9a-f]{32}$/', $id)) {
    http_response_code(400);
    header('X-Content-Type-Options: nosniff');
    exit('Invalid asset identifier');
}

try {
    $pdo = db();
    $stmt = $pdo->prepare(
        'SELECT original_name, mime_type, file_size, sha256, storage_file, enc_iv, enc_tag
         FROM media_assets
         WHERE id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
} catch (Throwable) {
    http_response_code(503);
    exit('Service unavailable');
}

if (!$row) {
    http_response_code(404);
    exit('Not found');
}

$etag = '"' . $row['sha256'] . '"';
if (!empty($_SERVER['HTTP_IF_NONE_MATCH']) && trim((string)$_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
    http_response_code(304);
    exit;
}

$vaultPath = VAULT_DIR . DIRECTORY_SEPARATOR . basename((string)$row['storage_file']);
if (!is_file($vaultPath)) {
    http_response_code(404);
    exit('Vault object missing');
}

$ciphertext = file_get_contents($vaultPath);
if ($ciphertext === false) {
    http_response_code(500);
    exit('Read error');
}

$plaintext = decrypt_bytes($ciphertext, (string)$row['enc_iv'], (string)$row['enc_tag']);
if ($plaintext === null) {
    http_response_code(500);
    exit('Integrity check failed');
}

$mime = (string)$row['mime_type'];
$allowedOut = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'video/mp4',
    'video/webm',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/csv',
];
if (!in_array($mime, $allowedOut, true)) {
    http_response_code(403);
    exit('Unsupported media type');
}

header('Content-Type: ' . $mime);
header('Content-Length: ' . strlen($plaintext));
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cross-Origin-Resource-Policy: same-origin');
header("Content-Security-Policy: default-src 'none'; sandbox");
header('ETag: ' . $etag);
header('Cache-Control: public, max-age=3600, must-revalidate');

$forceDownload = in_array($mime, [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/csv',
], true);

if ($forceDownload) {
    $safeName = preg_replace('/[^A-Za-z0-9._\-]/', '_', (string)$row['original_name']) ?: 'MACLIEVER_Document';
    header('Content-Disposition: attachment; filename="' . $safeName . '"');
} else {
    header('Content-Disposition: inline');
}

echo $plaintext;
exit;
