<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$admin = require_admin_auth();
$pdo = db();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// GET: List all encrypted uploaded assets
if ($method === 'GET') {
    $stmt = $pdo->query(
        'SELECT id, slot_key, original_name, mime_type, file_size, sha256, uploaded_by, created_at
         FROM media_assets
         ORDER BY created_at DESC
         LIMIT 120'
    );
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['url'] = '/api/file.php?id=' . $r['id'];
    }
    json_response(['ok' => true, 'assets' => $rows]);
}

require_csrf();

// DELETE: Remove asset from vault and MySQL
if ($method === 'DELETE' || ($method === 'POST' && (($_POST['action'] ?? '') === 'delete'))) {
    $body = $method === 'DELETE' ? read_json_body() : $_POST;
    $id = sanitize_text($body['id'] ?? '', 32, false);
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) {
        json_error('Invalid media asset ID.', 422);
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT storage_file, original_name FROM media_assets WHERE id = :id FOR UPDATE');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            $pdo->rollBack();
            json_error('Asset not found.', 404);
        }
        $del = $pdo->prepare('DELETE FROM media_assets WHERE id = :id');
        $del->execute([':id' => $id]);
        $pdo->commit();
    } catch (Throwable) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_error('Failed to delete media asset.', 500);
    }

    $vaultFile = VAULT_DIR . DIRECTORY_SEPARATOR . basename((string)$row['storage_file']);
    if (is_file($vaultFile)) {
        @unlink($vaultFile);
    }

    log_security_event($pdo, 'media_deleted', $admin['username'], "Deleted asset {$id} ({$row['original_name']})");
    json_response(['ok' => true, 'deletedId' => $id]);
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
$origName = sanitize_text(basename((string)($file['name'] ?? 'upload')), 150, false);
$origName = preg_replace('/[^A-Za-z0-9._\-\s]/', '_', $origName) ?: 'upload';

$rawSize = filesize($tmpPath);
if ($rawSize === false || $rawSize <= 0) {
    json_error('Uploaded file is empty.', 422);
}
if ($rawSize > 15 * 1024 * 1024) {
    json_error('Uploaded file exceeds maximum allowed size of 15 MB.', 413);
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
}
if ($detectedMime === '' || $detectedMime === 'application/octet-stream') {
    $detectedMime = $sigMime;
}

$cleanBytes = null;
$finalMime = null;

if ($kind === 'pdf' || $sigMime === 'application/pdf') {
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
    if ($w > $maxDim || $h > $maxDim) {
        $scale = min($maxDim / $w, $maxDim / $h);
        $nw = max(1, (int)round($w * $scale));
        $nh = max(1, (int)round($h * $scale));
        $resized = imagecreatetruecolor($nw, $nh);
        if ($detectedMime !== 'image/jpeg') {
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            $trans = imagecolorallocatealpha($resized, 0, 0, 0, 127);
            imagefilledrectangle($resized, 0, 0, $nw, $nh, $trans);
        }
        imagecopyresampled($resized, $srcImg, 0, 0, 0, 0, $nw, $nh, $w, $h);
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
}

// Encrypt clean sanitized binary at rest with AES-256-GCM inside non-executable storage/vault/
if (!is_dir(VAULT_DIR) && !mkdir(VAULT_DIR, 0750, true) && !is_dir(VAULT_DIR)) {
    json_error('Unable to prepare encrypted vault storage directory.', 500);
}

$assetId = bin2hex(random_bytes(16));
$storageFile = $assetId . '.enc';
$sha256 = hash('sha256', $cleanBytes);
$encrypted = encrypt_bytes($cleanBytes);

$targetPath = VAULT_DIR . DIRECTORY_SEPARATOR . $storageFile;
if (file_put_contents($targetPath, $encrypted['ciphertext'], LOCK_EX) === false) {
    json_error('Failed to write encrypted asset to vault.', 500);
}
@chmod($targetPath, 0640);

try {
    $ins = $pdo->prepare(
        'INSERT INTO media_assets (id, slot_key, original_name, mime_type, file_size, sha256, storage_file, enc_iv, enc_tag, uploaded_by)
         VALUES (:id, :slot, :orig, :mime, :sz, :sha, :sf, :iv, :tag, :by)'
    );
    $ins->execute([
        ':id' => $assetId,
        ':slot' => $slotKey,
        ':orig' => $origName,
        ':mime' => $finalMime,
        ':sz' => strlen($cleanBytes),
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
        'originalName' => $origName,
        'mimeType' => $finalMime,
        'fileSize' => strlen($cleanBytes),
        'url' => '/api/file.php?id=' . $assetId,
    ],
], 201);
