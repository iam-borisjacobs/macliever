<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/defaults.php';

$admin = require_permission('search');
$pdo = db();

$q = sanitize_text($_GET['q'] ?? '', 120, false);
if (mb_strlen($q, 'UTF-8') < 1) {
    json_response(['ok' => true, 'query' => '', 'results' => []]);
}
$needle = mb_strtolower($q, 'UTF-8');
$matches = fn(string $haystack): bool => str_contains(mb_strtolower($haystack, 'UTF-8'), $needle);

$defaults = get_default_cms_content();
$content = $defaults;
try {
    foreach ($pdo->query('SELECT section_key, payload_json FROM site_content')->fetchAll() as $row) {
        $k = (string)$row['section_key'];
        $dec = json_decode((string)$row['payload_json'], true);
        if (is_array($dec) && isset($content[$k])) {
            $content[$k] = array_merge($content[$k], $dec);
        }
    }
} catch (Throwable) {}

$results = [
    'pages' => [],
    'ventures' => [],
    'articles' => [],
    'leadership' => [],
    'media' => [],
    'messages' => [],
];

// 1. Pages & Sections
$pageLabels = [
    'home' => ['Home', 'pages'],
    'about' => ['About Us', 'pages'],
    'operating_model' => ['Operating Model', 'pages'],
    'organization' => ['Organization', 'organization'],
    'ventures' => ['Ventures', 'ventures'],
    'impact' => ['Impact', 'impact'],
    'dispatch' => ['Dispatch', 'dispatch'],
    'partnerships' => ['Partnerships', 'partnerships'],
    'contact' => ['Contact', 'contact'],
    'global' => ['Global & Emails', 'settings'],
    'community' => ['Community Popup', 'community'],
];
foreach ($pageLabels as $key => [$label, $perm]) {
    if (!admin_has_permission($admin, $perm)) continue;
    $blob = $label . ' ' . json_encode($content[$key] ?? [], JSON_UNESCAPED_UNICODE);
    if ($matches($blob)) {
        $results['pages'][] = [
            'tab' => $key,
            'title' => $label,
            'subtitle' => 'Page / Settings Section',
        ];
    }
}

// 2. Ventures
if (admin_has_permission($admin, 'ventures')) {
    foreach (($content['ventures']['items'] ?? []) as $v) {
        $blob = ($v['name'] ?? '') . ' ' . ($v['fullTitle'] ?? '') . ' ' . ($v['sector'] ?? '') . ' ' . ($v['summary'] ?? '');
        if ($matches($blob)) {
            $results['ventures'][] = [
                'tab' => 'ventures',
                'slug' => $v['slug'] ?? '',
                'title' => $v['name'] ?? 'Venture',
                'subtitle' => ($v['sector'] ?? '') . ' · ' . ($v['status'] ?? 'published'),
            ];
        }
    }
}

// 3. Dispatch Articles
if (admin_has_permission($admin, 'dispatch')) {
    foreach (($content['dispatch']['stories'] ?? []) as $s) {
        $blob = ($s['title'] ?? '') . ' ' . ($s['category'] ?? '') . ' ' . ($s['excerpt'] ?? '') . ' ' . ($s['author'] ?? '');
        if ($matches($blob)) {
            $results['articles'][] = [
                'tab' => 'dispatch',
                'slug' => $s['slug'] ?? '',
                'title' => $s['title'] ?? 'Dispatch',
                'subtitle' => ($s['category'] ?? '') . ' · ' . ($s['status'] ?? 'published'),
            ];
        }
    }
}

// 4. Leadership Profiles
if (admin_has_permission($admin, 'organization')) {
    $o = $content['organization'] ?? [];
    $leaders = [
        ['name' => $o['chairmanName'] ?? '', 'role' => $o['chairmanSubrole'] ?? 'Chairman & Founder', 'sec' => 'chairman'],
        ['name' => $o['mdName'] ?? '', 'role' => $o['mdSubrole'] ?? 'Managing Director', 'sec' => 'md'],
    ];
    foreach (($o['csuite'] ?? []) as $c) {
        $leaders[] = ['name' => $c['name'] ?: ($c['title'] ?? ''), 'role' => $c['title'] ?? 'Executive Suite', 'sec' => 'csuite'];
    }
    foreach (($o['ebmMembers'] ?? []) as $m) {
        $leaders[] = ['name' => $m['name'] ?? '', 'role' => $m['designation'] ?? 'Board Member', 'sec' => 'ebm'];
    }
    foreach (($o['branchDirectors'] ?? []) as $b) {
        $leaders[] = ['name' => $b['name'] ?: ($b['title'] ?? ''), 'role' => $b['branch'] ?? 'Director', 'sec' => 'directors'];
    }
    foreach (($o['customSections'] ?? []) as $cs) {
        foreach (($cs['members'] ?? []) as $cm) {
            $leaders[] = ['name' => $cm['name'] ?? '', 'role' => $cm['role'] ?? ($cs['title'] ?? 'Leadership'), 'sec' => 'custom:' . ($cs['id'] ?? '')];
        }
    }
    foreach ($leaders as $ld) {
        if ($ld['name'] !== '' && $matches($ld['name'] . ' ' . $ld['role'])) {
            $results['leadership'][] = [
                'tab' => 'organization',
                'sectionId' => $ld['sec'],
                'title' => $ld['name'],
                'subtitle' => $ld['role'],
            ];
        }
    }
}

// 5. Media Vault
if (admin_has_permission($admin, 'media')) {
    try {
        $mStmt = $pdo->prepare(
            'SELECT id, original_name, folder, mime_type, file_size FROM media_assets
             WHERE original_name LIKE :q OR folder LIKE :q2 OR slot_key LIKE :q3
             ORDER BY created_at DESC LIMIT 12'
        );
        $like = '%' . $q . '%';
        $mStmt->execute([':q' => $like, ':q2' => $like, ':q3' => $like]);
        foreach ($mStmt->fetchAll() as $m) {
            $results['media'][] = [
                'tab' => 'vault',
                'id' => $m['id'],
                'title' => $m['original_name'],
                'subtitle' => ($m['folder'] ?: 'General') . ' · ' . $m['mime_type'],
            ];
        }
    } catch (Throwable) {}
}

// 6. Messages & Enquiries (decrypted in memory strictly when admin has inbox permission)
if (admin_has_permission($admin, 'inbox')) {
    try {
        $sStmt = $pdo->query('SELECT id, kind, ref_code, payload_enc, enc_iv, enc_tag, status, created_at FROM submissions ORDER BY id DESC LIMIT 150');
        foreach ($sStmt->fetchAll() as $row) {
            $plain = decrypt_string((string)$row['payload_enc'], (string)$row['enc_iv'], (string)$row['enc_tag']);
            if ($plain === null) continue;
            $d = json_decode($plain, true) ?: [];
            $channelsStr = is_array($d['channels'] ?? null) ? implode(', ', $d['channels']) : (string)($d['channel'] ?? '');
            $blob = ($row['ref_code'] ?? '') . ' ' . ($d['name'] ?? '') . ' ' . ($d['email'] ?? '') . ' ' . ($d['venture'] ?? '') . ' ' . $channelsStr . ' ' . ($d['message'] ?? '');
            if ($matches($blob)) {
                $results['messages'][] = [
                    'tab' => 'inbox',
                    'id' => (int)$row['id'],
                    'title' => ($d['name'] ?: ($d['email'] ?? 'Submission')) . ($row['ref_code'] ? ' · ' . $row['ref_code'] : ''),
                    'subtitle' => strtoupper((string)$row['kind']) . ' · ' . ($row['status'] ?? 'new') . ' · ' . $row['created_at'],
                ];
                if (count($results['messages']) >= 12) break;
            }
        }
    } catch (Throwable) {}
}

json_response([
    'ok' => true,
    'query' => $q,
    'results' => $results,
]);
