<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$admin = require_permission('media');
$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// GET: List all encrypted uploaded assets (with folders & dimensions)
if ($method === 'GET') {
    $stmt = $pdo->query(
        'SELECT id, slot_key, folder, original_name, mime_type, file_size, width, height, sha256, uploaded_by, created_at
         FROM media_assets
         ORDER BY created_at DESC
         LIMIT 250'
    );
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['url'] = '/api/file.php?id=' . $r['id'];
    }
    json_response(['ok' => true, 'assets' => $rows]);
}

require_csrf();

// PATCH: Update folder or display filename for an asset
if ($method === 'PATCH') {
    $body = read_json_body();
    $id = sanitize_text($body['id'] ?? '', 32, false);
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) {
        json_error('Invalid media asset ID.', 422);
    }
    $sets = [];
    $params = [':id' => $id];
    if (array_key_exists('folder', $body)) {
        $folder = sanitize_text($body['folder'], 64, false);
        $folder = preg_replace('/[^A-Za-z0-9 _\-]/', '', $folder) ?: 'General';
        $sets[] = 'folder = :folder';
        $params[':folder'] = $folder;
    }
    if (array_key_exists('originalName', $body)) {
        $name = sanitize_text(basename((string)$body['originalName']), 150, false);
        $name = preg_replace('/[^A-Za-z0-9._\-\s]/', '_', $name) ?: 'asset';
        $sets[] = 'original_name = :name';
        $params[':name'] = $name;
    }
    if (!$sets) {
        json_error('No valid fields to update.', 422);
    }
    $upd = $pdo->prepare('UPDATE media_assets SET ' . implode(', ', $sets) . ' WHERE id = :id');
    $upd->execute($params);
    log_security_event($pdo, 'media_updated', $admin['username'], "Updated asset {$id}");
    json_response(['ok' => true, 'id' => $id]);
}

// DELETE: Remove single OR bulk assets from vault and MySQL
if ($method === 'DELETE' || ($method === 'POST' && (($_POST['action'] ?? '') === 'delete'))) {
    $body = $method === 'DELETE' ? read_json_body() : $_POST;
    $ids = [];
    if (isset($body['ids']) && is_array($body['ids'])) {
        foreach (array_slice($body['ids'], 0, 50) as $rawId) {
            $cid = sanitize_text($rawId, 32, false);
            if (preg_match('/^[0-9a-f]{32}$/', $cid)) {
                $ids[] = $cid;
            }
        }
        $ids = array_values(array_unique($ids));
    } else {
        $cid = sanitize_text($body['id'] ?? '', 32, false);
        if (preg_match('/^[0-9a-f]{32}$/', $cid)) {
            $ids[] = $cid;
        }
    }
    if (!$ids) {
        json_error('Invalid media asset ID.', 422);
    }

    $deletedFiles = [];
    $pdo->beginTransaction();
    try {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $pdo->prepare("SELECT id, storage_file, original_name FROM media_assets WHERE id IN ({$placeholders}) FOR UPDATE");
        $stmt->execute($ids);
        $rows = $stmt->fetchAll();
        if (!$rows) {
            $pdo->rollBack();
            json_error('Asset not found.', 404);
        }
        $del = $pdo->prepare("DELETE FROM media_assets WHERE id IN ({$placeholders})");
        $del->execute($ids);
        $pdo->commit();
        $deletedFiles = $rows;
    } catch (Throwable) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_error('Failed to delete media asset.', 500);
    }

    foreach ($deletedFiles as $row) {
        $vaultFile = VAULT_DIR . DIRECTORY_SEPARATOR . basename((string)$row['storage_file']);
        if (is_file($vaultFile)) {
            @unlink($vaultFile);
        }
    }

    log_security_event($pdo, 'media_deleted', $admin['username'], 'Deleted ' . count($deletedFiles) . ' asset(s)');
    json_response(['ok' => true, 'deletedId' => $ids[0], 'deletedIds' => array_column($deletedFiles, 'id')]);
}

if ($method !== 'POST') {
    json_error('Method not allowed.', 405);
}

// POST: Hardened & AES-256-GCM encrypted file upload
if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
    json_error('No file uploaded.', 422);
}

$file = $_FILES['file'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    json_error('Upload error code: ' . (int)($file['error'] ?? -1), 422);
}

$tmpPath = (string)($file['tmp_name'] ?? '');
if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
    json_error('Invalid uploaded file handle.', 400);
}

$kind = sanitize_text($_POST['kind'] ?? 'image', 16, false);
$slotKey = sanitize_text($_POST['slot'] ?? 'general', 100, false);
$folder = sanitize_text($_POST['folder'] ?? 'General', 64, false);
$folder = preg_replace('/[^A-Za-z0-9 _\-]/', '', $folder) ?: 'General';
$replaceId = sanitize_text($_POST['replaceId'] ?? '', 32, false);
if ($replaceId !== '' && !preg_match('/^[0-9a-f]{32}$/', $replaceId)) {
    json_error('Invalid replace asset ID.', 422);
}
$origName = sanitize_text(basename((string)($file['name'] ?? 'upload')), 150, false);
$origName = preg_replace('/[^A-Za-z0-9._\-\s]/', '_', $origName) ?: 'upload';

$rawSize = filesize($tmpPath);
if ($rawSize === false || $rawSize <= 0) {
    json_error('Uploaded file is empty.', 422);
}
$maxAllowed = ($kind === 'video') ? (25 * 1024 * 1024) : (15 * 1024 * 1024);
if ($rawSize > $maxAllowed) {
    json_error('Uploaded file exceeds maximum allowed size.', 413);
}

$rawBytes = file_get_contents($tmpPath);
if ($rawBytes === false || strlen($rawBytes) === 0) {
    json_error('Unable to read uploaded file.', 422);
}

// Magic-byte MIME verification via fileinfo buffer + explicit header signatures
// (NEVER trust browser MIME or filename extension; buffer() avoids Windows temp-path finfo bugs)
$detectedMime = '';
if (class_exists('finfo')) {
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detectedMime = (string)@$finfo->buffer($rawBytes);
}
$sigMime = '';
if (str_starts_with($rawBytes, "\xFF\xD8\xFF")) {
    $sigMime = 'image/jpeg';
} elseif (str_starts_with($rawBytes, "\x89PNG\r\n\x1A\n")) {
    $sigMime = 'image/png';
} elseif (strlen($rawBytes) >= 12 && substr($rawBytes, 0, 4) === 'RIFF' && substr($rawBytes, 8, 4) === 'WEBP') {
    $sigMime = 'image/webp';
} elseif (str_starts_with($rawBytes, '%PDF-')) {
    $sigMime = 'application/pdf';
} elseif (strlen($rawBytes) >= 12 && substr($rawBytes, 4, 4) === 'ftyp') {
    $sigMime = 'video/mp4';
} elseif (str_starts_with($rawBytes, "\x1A\x45\xDF\xA3")) {
    $sigMime = 'video/webm';
} elseif (str_starts_with($rawBytes, "PK\x03\x04") && str_ends_with(strtolower($origName), '.docx')) {
    $sigMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
} elseif ($kind === 'document' && (str_ends_with(strtolower($origName), '.txt') || str_ends_with(strtolower($origName), '.csv'))) {
    // Reject binary/PHP tags inside plain text documents
    if (preg_match('/<\?php|<\?=|<script/i', $rawBytes)) {
        json_error('Rejected document containing executable markup.', 422);
    }
    $sigMime = str_ends_with(strtolower($origName), '.csv') ? 'text/csv' : 'text/plain';
}
if ($detectedMime === '' || $detectedMime === 'application/octet-stream') {
    $detectedMime = $sigMime;
}

$cleanBytes = null;
$finalMime = null;
$imgWidth = null;
$imgHeight = null;

if ($kind === 'video' || in_array($sigMime, ['video/mp4', 'video/webm'], true)) {
    if (!in_array($sigMime, ['video/mp4', 'video/webm'], true)) {
        json_error('Only valid MP4 or WebM videos are permitted.', 422);
    }
    $cleanBytes = $rawBytes;
    $finalMime = $sigMime;
} elseif ($kind === 'document' && in_array($sigMime, ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/csv'], true)) {
    $cleanBytes = $rawBytes;
    $finalMime = $sigMime;
} elseif ($kind === 'pdf' || $sigMime === 'application/pdf') {
    if ($sigMime !== 'application/pdf' || ($detectedMime !== '' && $detectedMime !== 'application/pdf')) {
        json_error('Only valid PDF documents are allowed for this slot.', 422);
    }
    // Reject active script/launch/form/XFA actions inside PDFs (PDF XSS / RCE defense)
    if (preg_match('/\/(JavaScript|JS|Launch|OpenAction|AA|RichMedia|SubmitForm|GoToR|XFA)\b/i', $rawBytes)) {
        log_security_event($pdo, 'upload_blocked_pdf', $admin['username'], "Rejected active-script PDF: {$origName}");
        json_error('Rejected PDF containing active scripting or launch actions.', 422);
    }
    $cleanBytes = $rawBytes;
    $finalMime = 'application/pdf';
} else {
    // Image pipeline: strictly JPEG, PNG, or WebP (SVG intentionally blocked to prevent stored XSS)
    if ($rawSize > 8 * 1024 * 1024) {
        json_error('Image exceeds maximum allowed size of 8 MB.', 413);
    }
    $allowedImageMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!in_array($sigMime, $allowedImageMimes, true) || !in_array($detectedMime, $allowedImageMimes, true) || $sigMime !== $detectedMime) {
        log_security_event($pdo, 'upload_blocked_mime', $admin['username'], "Rejected MIME {$detectedMime}: {$origName}");
        json_error('Only JPEG, PNG, and WebP images are permitted.', 422);
    }

    $imgInfo = @getimagesize($tmpPath);
    if ($imgInfo === false || empty($imgInfo[0]) || empty($imgInfo[1])) {
        json_error('Invalid or corrupted image file.', 422);
    }
    $w = (int)$imgInfo[0];
    $h = (int)$imgInfo[1];
    if ($w > 8000 || $h > 8000 || ($w * $h) > 40000000) {
        json_error('Image pixel dimensions exceed safe processing limits.', 422);
    }

    // Decode into raw pixel buffer & re-encode from scratch via GD -> strips ALL EXIF, polyglots, PHP webshells
    $srcImg = match ($detectedMime) {
        'image/jpeg' => @imagecreatefromjpeg($tmpPath),
        'image/png'  => @imagecreatefrompng($tmpPath),
        'image/webp' => @imagecreatefromwebp($tmpPath),
        default      => false,
    };
    if (!$srcImg) {
        json_error('Unable to decode image safely.', 422);
    }

    // Cap maximum dimension to 2200px while preserving aspect ratio
    $maxDim = 2200;
    $dstImg = $srcImg;
    $finalW = $w;
    $finalH = $h;
    if ($w > $maxDim || $h > $maxDim) {
        $scale = min($maxDim / $w, $maxDim / $h);
        $finalW = max(1, (int)round($w * $scale));
        $finalH = max(1, (int)round($h * $scale));
        $resized = imagecreatetruecolor($finalW, $finalH);
        if ($detectedMime !== 'image/jpeg') {
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            $trans = imagecolorallocatealpha($resized, 0, 0, 0, 127);
            imagefilledrectangle($resized, 0, 0, $finalW, $finalH, $trans);
        }
        imagecopyresampled($resized, $srcImg, 0, 0, 0, 0, $finalW, $finalH, $w, $h);
        imagedestroy($srcImg);
        $dstImg = $resized;
    }

    ob_start();
    $okEncode = match ($detectedMime) {
        'image/jpeg' => imagejpeg($dstImg, null, 88),
        'image/png'  => (function ($im) {
            imagesavealpha($im, true);
            return imagepng($im, null, 6);
        })($dstImg),
        'image/webp' => (function ($im) {
            imagesavealpha($im, true);
            return imagewebp($im, null, 86);
        })($dstImg),
        default => false,
    };
    $reencoded = ob_get_clean();
    imagedestroy($dstImg);

    if (!$okEncode || !is_string($reencoded) || strlen($reencoded) === 0) {
        json_error('Failed to safely re-encode uploaded image.', 500);
    }
    $cleanBytes = $reencoded;
    $finalMime = $detectedMime;
    $imgWidth = $finalW;
    $imgHeight = $finalH;
}

// Encrypt clean sanitized binary at rest with AES-256-GCM inside non-executable storage/vault/
if (!is_dir(VAULT_DIR) && !mkdir(VAULT_DIR, 0750, true) && !is_dir(VAULT_DIR)) {
    json_error('Unable to prepare encrypted vault storage directory.', 500);
}

$sha256 = hash('sha256', $cleanBytes);
$encrypted = encrypt_bytes($cleanBytes);

if ($replaceId !== '') {
    $existStmt = $pdo->prepare('SELECT id, slot_key, folder, storage_file FROM media_assets WHERE id = :id LIMIT 1');
    $existStmt->execute([':id' => $replaceId]);
    $existRow = $existStmt->fetch();
    if (!$existRow) {
        json_error('Target asset to replace not found.', 404);
    }
    $assetId = $replaceId;
    $storageFile = basename((string)$existRow['storage_file']);
    $targetPath = VAULT_DIR . DIRECTORY_SEPARATOR . $storageFile;
    if (file_put_contents($targetPath, $encrypted['ciphertext'], LOCK_EX) === false) {
        json_error('Failed to overwrite encrypted asset in vault.', 500);
    }
    @chmod($targetPath, 0640);
    $upd = $pdo->prepare(
        'UPDATE media_assets
         SET original_name = :orig, mime_type = :mime, file_size = :sz, width = :w, height = :h,
             sha256 = :sha, enc_iv = :iv, enc_tag = :tag, uploaded_by = :by
         WHERE id = :id'
    );
    $upd->execute([
        ':orig' => $origName,
        ':mime' => $finalMime,
        ':sz' => strlen($cleanBytes),
        ':w' => $imgWidth,
        ':h' => $imgHeight,
        ':sha' => $sha256,
        ':iv' => $encrypted['iv'],
        ':tag' => $encrypted['tag'],
        ':by' => $admin['username'],
        ':id' => $assetId,
    ]);
    log_security_event($pdo, 'media_replaced', $admin['username'], "Replaced asset id={$assetId} ({$finalMime})");
    json_response([
        'ok' => true,
        'replaced' => true,
        'asset' => [
            'id' => $assetId,
            'slotKey' => $existRow['slot_key'],
            'folder' => $existRow['folder'] ?: 'General',
            'originalName' => $origName,
            'mimeType' => $finalMime,
            'fileSize' => strlen($cleanBytes),
            'width' => $imgWidth,
            'height' => $imgHeight,
            'url' => '/api/file.php?id=' . $assetId,
        ],
    ], 200);
}

$assetId = bin2hex(random_bytes(16));
$storageFile = $assetId . '.enc';
$targetPath = VAULT_DIR . DIRECTORY_SEPARATOR . $storageFile;
if (file_put_contents($targetPath, $encrypted['ciphertext'], LOCK_EX) === false) {
    json_error('Failed to write encrypted asset to vault.', 500);
}
@chmod($targetPath, 0640);

try {
    $ins = $pdo->prepare(
        'INSERT INTO media_assets (id, slot_key, folder, original_name, mime_type, file_size, width, height, sha256, storage_file, enc_iv, enc_tag, uploaded_by)
         VALUES (:id, :slot, :folder, :orig, :mime, :sz, :w, :h, :sha, :sf, :iv, :tag, :by)'
    );
    $ins->execute([
        ':id' => $assetId,
        ':slot' => $slotKey,
        ':folder' => $folder,
        ':orig' => $origName,
        ':mime' => $finalMime,
        ':sz' => strlen($cleanBytes),
        ':w' => $imgWidth,
        ':h' => $imgHeight,
        ':sha' => $sha256,
        ':sf' => $storageFile,
        ':iv' => $encrypted['iv'],
        ':tag' => $encrypted['tag'],
        ':by' => $admin['username'],
    ]);
} catch (Throwable) {
    @unlink($targetPath);
    json_error('Failed to register encrypted asset metadata.', 500);
}

log_security_event($pdo, 'media_uploaded', $admin['username'], "Encrypted {$finalMime} ({$slotKey}) id={$assetId}");

json_response([
    'ok' => true,
    'asset' => [
        'id' => $assetId,
        'slotKey' => $slotKey,
        'folder' => $folder,
        'originalName' => $origName,
        'mimeType' => $finalMime,
        'fileSize' => strlen($cleanBytes),
        'width' => $imgWidth,
        'height' => $imgHeight,
        'url' => '/api/file.php?id=' . $assetId,
    ],
], 201);
