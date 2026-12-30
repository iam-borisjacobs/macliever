<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/defaults.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

/**
 * PUBLIC POST: Lightweight first-party, privacy-friendly page view beacon.
 * Filters bots before opening MySQL so crawlers & traffic spikes never waste DB connections.
 */
if ($method === 'POST') {
    require_same_origin();

    // Drop known bots/crawlers immediately with 0 MySQL queries
    $uaRaw = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (
        $uaRaw !== '' &&
        preg_match('/bot|crawl|spider|slurp|bingpreview|lighthouse|headless|pingdom|uptimerobot|ahrefs|semrush|mj12bot|dotbot|facebookexternalhit|whatsapp|twitterbot/i', $uaRaw)
    ) {
        json_response(['ok' => true], 202);
    }

    $body = read_json_body(4096);

    $route = sanitize_text($body['route'] ?? '/', 160, false);
    if ($route === '' || !str_starts_with($route, '/')) {
        $route = '/' . ltrim($route, '/');
    }
    $route = preg_replace('/[^A-Za-z0-9\/_\-]/', '', $route) ?: '/';
    if (strlen($route) > 120) {
        $route = substr($route, 0, 120);
    }

    $rawRef = sanitize_text($body['referrer'] ?? '', 300, false);
    $refHost = 'Direct';
    if ($rawRef !== '') {
        $parsedHost = strtolower((string)(parse_url($rawRef, PHP_URL_HOST) ?? ''));
        $selfHost = strtolower((string)(parse_url('https://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST) ?? ''));
        if ($parsedHost !== '' && $parsedHost !== $selfHost && !str_ends_with($parsedHost, '.' . $selfHost)) {
            $refHost = preg_replace('/^www\./', '', $parsedHost);
            $refHost = substr($refHost, 0, 120) ?: 'Direct';
        }
    }

    $device = sanitize_text($body['device'] ?? '', 16, false);
    if (!in_array($device, ['desktop', 'tablet', 'mobile'], true)) {
        $ua = strtolower((string)($_SERVER['HTTP_USER_AGENT'] ?? ''));
        if (str_contains($ua, 'ipad') || str_contains($ua, 'tablet')) {
            $device = 'tablet';
        } elseif (preg_match('/mobile|iphone|android/i', $ua)) {
            $device = 'mobile';
        } else {
            $device = 'desktop';
        }
    }

    $sessId = sanitize_text($body['sessionId'] ?? '', 32, false);
    if (!preg_match('/^[A-Za-z0-9_\-]{8,32}$/', $sessId)) {
        $sessId = substr(hash('sha256', client_ip_hash() . '|' . date('Y-m-d-H')), 0, 32);
    }

    // Privacy-friendly daily anonymous visitor hash
    $visitorHash = hash('sha256', client_ip_hash() . '|' . date('Y-m-d') . '|' . substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 120));

    // Best-effort country detection from reverse proxy / CDN header when present (never fabricated)
    $country = 'Unknown';
    foreach (['HTTP_CF_IPCOUNTRY', 'GEOIP_COUNTRY_CODE', 'HTTP_X_COUNTRY_CODE'] as $hdr) {
        $v = strtoupper(trim((string)($_SERVER[$hdr] ?? '')));
        if (preg_match('/^[A-Z]{2}$/', $v) && $v !== 'XX') {
            $country = $v;
            break;
        }
    }

    // Simple burst guard: ignore > 60 hits from same visitor_hash in 1 minute
    try {
        $pdo = db();
        $rate = $pdo->prepare('SELECT COUNT(*) FROM analytics_events WHERE visitor_hash = :v AND created_at > DATE_SUB(NOW(), INTERVAL 1 MINUTE)');
        $rate->execute([':v' => $visitorHash]);
        if ((int)$rate->fetchColumn() < 60) {
            $ins = $pdo->prepare(
                'INSERT INTO analytics_events (visitor_hash, session_id, route, referrer_host, device_type, country_code)
                 VALUES (:vh, :sid, :rt, :ref, :dev, :cc)'
            );
            $ins->execute([
                ':vh' => $visitorHash,
                ':sid' => $sessId,
                ':rt' => $route,
                ':ref' => $refHost,
                ':dev' => $device,
                ':cc' => $country,
            ]);
        }
    } catch (Throwable) {
        // Never break public site if analytics table is missing
    }

    json_response(['ok' => true], 202);
}

if ($method !== 'GET') {
    json_error('Method not allowed.', 405);
}

// ADMIN GET: Full Dashboard Overview & Analytics Aggregation (100% Real Data Only)
$admin = require_admin_auth();
if (!admin_has_permission($admin, 'dashboard') && !admin_has_permission($admin, 'analytics')) {
    json_error('You do not have permission to view analytics.', 403);
}
$pdo = db();

$range = sanitize_text($_GET['range'] ?? '30d', 16, false);
$fromParam = sanitize_text($_GET['from'] ?? '', 16, false);
$toParam = sanitize_text($_GET['to'] ?? '', 16, false);

// Use MySQL's own NOW() so date boundaries always match MySQL CURRENT_TIMESTAMP regardless of PHP timezone
$dbNowStr = (string)($pdo->query('SELECT NOW()')->fetchColumn() ?: date('Y-m-d H:i:s'));
$now = new DateTimeImmutable($dbNowStr);
$endDt = $now->setTime(23, 59, 59);
switch ($range) {
    case 'today':
        $startDt = $now->setTime(0, 0, 0);
        break;
    case '7d':
        $startDt = $now->modify('-6 days')->setTime(0, 0, 0);
        break;
    case '90d':
        $startDt = $now->modify('-89 days')->setTime(0, 0, 0);
        break;
    case 'month':
        $startDt = $now->modify('first day of this month')->setTime(0, 0, 0);
        break;
    case 'custom':
        $pFrom = DateTimeImmutable::createFromFormat('Y-m-d', $fromParam);
        $pTo = DateTimeImmutable::createFromFormat('Y-m-d', $toParam);
        if ($pFrom && $pTo && $pFrom <= $pTo) {
            $startDt = $pFrom->setTime(0, 0, 0);
            $endDt = $pTo->setTime(23, 59, 59);
        } else {
            $startDt = $now->modify('-29 days')->setTime(0, 0, 0);
            $range = '30d';
        }
        break;
    default:
        $range = '30d';
        $startDt = $now->modify('-29 days')->setTime(0, 0, 0);
        break;
}

$spanSeconds = max(86400, $endDt->getTimestamp() - $startDt->getTimestamp() + 1);
$prevEndDt = $startDt->modify('-1 second');
$prevStartDt = $prevEndDt->modify('-' . $spanSeconds . ' seconds');

$curStart = $startDt->format('Y-m-d H:i:s');
$curEnd = $endDt->format('Y-m-d H:i:s');
$prevStart = $prevStartDt->format('Y-m-d H:i:s');
$prevEnd = $prevEndDt->format('Y-m-d H:i:s');

function pct_delta(int $cur, int $prev): ?float {
    if ($prev === 0) {
        return $cur > 0 ? 100.0 : 0.0;
    }
    return round((($cur - $prev) / $prev) * 100, 1);
}

// 1. Traffic metrics from real analytics_events table
$traffic = [
    'visitors' => 0, 'prevVisitors' => 0, 'visitorsDelta' => 0.0,
    'uniqueVisitors' => 0, 'prevUniqueVisitors' => 0, 'uniqueDelta' => 0.0,
    'pageViews' => 0, 'prevPageViews' => 0, 'pageViewsDelta' => 0.0,
    'hasData' => false,
];
$dailyTraffic = [];
$topPages = [];
$topVentures = [];
$sources = [];
$devices = [];
$geos = [];

try {
    $qCur = $pdo->prepare(
        'SELECT COUNT(*) AS pv, COUNT(DISTINCT session_id) AS vis, COUNT(DISTINCT visitor_hash) AS uniq
         FROM analytics_events WHERE created_at BETWEEN :s AND :e'
    );
    $qCur->execute([':s' => $curStart, ':e' => $curEnd]);
    $cRow = $qCur->fetch() ?: ['pv' => 0, 'vis' => 0, 'uniq' => 0];

    $qPrev = $pdo->prepare(
        'SELECT COUNT(*) AS pv, COUNT(DISTINCT session_id) AS vis, COUNT(DISTINCT visitor_hash) AS uniq
         FROM analytics_events WHERE created_at BETWEEN :s AND :e'
    );
    $qPrev->execute([':s' => $prevStart, ':e' => $prevEnd]);
    $pRow = $qPrev->fetch() ?: ['pv' => 0, 'vis' => 0, 'uniq' => 0];

    $totalEver = (int)$pdo->query('SELECT COUNT(*) FROM analytics_events')->fetchColumn();

    $traffic = [
        'visitors' => (int)$cRow['vis'],
        'prevVisitors' => (int)$pRow['vis'],
        'visitorsDelta' => pct_delta((int)$cRow['vis'], (int)$pRow['vis']),
        'uniqueVisitors' => (int)$cRow['uniq'],
        'prevUniqueVisitors' => (int)$pRow['uniq'],
        'uniqueDelta' => pct_delta((int)$cRow['uniq'], (int)$pRow['uniq']),
        'pageViews' => (int)$cRow['pv'],
        'prevPageViews' => (int)$pRow['pv'],
        'pageViewsDelta' => pct_delta((int)$cRow['pv'], (int)$pRow['pv']),
        'hasData' => $totalEver > 0,
        'totalRecordedEvents' => $totalEver,
    ];

    $qDaily = $pdo->prepare(
        'SELECT DATE(created_at) AS d, COUNT(*) AS pv, COUNT(DISTINCT session_id) AS vis, COUNT(DISTINCT visitor_hash) AS uniq
         FROM analytics_events WHERE created_at BETWEEN :s AND :e
         GROUP BY DATE(created_at) ORDER BY d ASC'
    );
    $qDaily->execute([':s' => $curStart, ':e' => $curEnd]);
    foreach ($qDaily->fetchAll() as $r) {
        $dailyTraffic[$r['d']] = ['views' => (int)$r['pv'], 'visitors' => (int)$r['vis'], 'unique' => (int)$r['uniq']];
    }

    $qPages = $pdo->prepare(
        'SELECT route, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS uniq
         FROM analytics_events WHERE created_at BETWEEN :s AND :e
         GROUP BY route ORDER BY views DESC LIMIT 10'
    );
    $qPages->execute([':s' => $curStart, ':e' => $curEnd]);
    $topPages = $qPages->fetchAll();

    $qVent = $pdo->prepare(
        "SELECT route, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS uniq
         FROM analytics_events WHERE created_at BETWEEN :s AND :e AND route LIKE '/ventures/%'
         GROUP BY route ORDER BY views DESC LIMIT 8"
    );
    $qVent->execute([':s' => $curStart, ':e' => $curEnd]);
    $topVentures = $qVent->fetchAll();

    $qSrc = $pdo->prepare(
        'SELECT referrer_host AS source, COUNT(*) AS visits
         FROM analytics_events WHERE created_at BETWEEN :s AND :e
         GROUP BY referrer_host ORDER BY visits DESC LIMIT 8'
    );
    $qSrc->execute([':s' => $curStart, ':e' => $curEnd]);
    $sources = $qSrc->fetchAll();

    $qDev = $pdo->prepare(
        'SELECT device_type AS device, COUNT(*) AS visits
         FROM analytics_events WHERE created_at BETWEEN :s AND :e
         GROUP BY device_type ORDER BY visits DESC'
    );
    $qDev->execute([':s' => $curStart, ':e' => $curEnd]);
    $devices = $qDev->fetchAll();

    $qGeo = $pdo->prepare(
        'SELECT country_code AS country, COUNT(*) AS visits
         FROM analytics_events WHERE created_at BETWEEN :s AND :e
         GROUP BY country_code ORDER BY visits DESC LIMIT 10'
    );
    $qGeo->execute([':s' => $curStart, ':e' => $curEnd]);
    $geos = $qGeo->fetchAll();
} catch (Throwable) {
    // Graceful if analytics_events table not yet created
}

// 2. Content metrics from live site_content + defaults
$defaults = get_default_cms_content();
$contentMap = $defaults;
$recentPages = [];
try {
    $st = $pdo->query('SELECT section_key, payload_json, updated_by, updated_at FROM site_content ORDER BY updated_at DESC');
    foreach ($st->fetchAll() as $row) {
        $k = (string)$row['section_key'];
        $dec = json_decode((string)$row['payload_json'], true);
        if (is_array($dec) && isset($contentMap[$k])) {
            $contentMap[$k] = array_merge($contentMap[$k], $dec);
        }
        $recentPages[] = [
            'sectionKey' => $k,
            'updatedBy' => $row['updated_by'] ?: 'system',
            'updatedAt' => $row['updated_at'],
        ];
    }
} catch (Throwable) {}

$venturesList = is_array($contentMap['ventures']['items'] ?? null) ? $contentMap['ventures']['items'] : [];
$activeVentures = array_values(array_filter($venturesList, fn($v) => ($v['status'] ?? 'published') !== 'archived'));
$storiesList = is_array($contentMap['dispatch']['stories'] ?? null) ? $contentMap['dispatch']['stories'] : [];
$publishedArticles = array_values(array_filter($storiesList, fn($s) => ($s['status'] ?? 'published') === 'published'));

$publishedPageKeys = ['home', 'about', 'operating_model', 'organization', 'ventures', 'impact', 'dispatch', 'partnerships', 'contact'];
$publishedPagesCount = count($publishedPageKeys);

$ga4Id = sanitize_text($contentMap['global']['ga4MeasurementId'] ?? '', 40, false);
$gscToken = sanitize_text($contentMap['global']['gscVerificationMeta'] ?? '', 120, false);

// 3. Submissions / Enquiries / Subscribers metrics (100% real from submissions table)
$subCur = ['contact' => 0, 'newsletter' => 0, 'community' => 0];
$subPrev = ['contact' => 0, 'newsletter' => 0, 'community' => 0];
$subAll = ['contact' => 0, 'newsletter' => 0, 'community' => 0];
$unreadMessages = 0;
$dailySubs = [];
$recentEnquiries = [];
$recentMessages = [];
$canReadInbox = admin_has_permission($admin, 'inbox');

try {
    foreach ($pdo->query('SELECT kind, COUNT(*) AS c FROM submissions GROUP BY kind')->fetchAll() as $r) {
        $subAll[$r['kind']] = (int)$r['c'];
    }
    $unreadMessages = (int)$pdo->query('SELECT COUNT(*) FROM submissions WHERE is_read = 0 AND is_archived = 0')->fetchColumn();

    $qSC = $pdo->prepare('SELECT kind, COUNT(*) AS c FROM submissions WHERE created_at BETWEEN :s AND :e GROUP BY kind');
    $qSC->execute([':s' => $curStart, ':e' => $curEnd]);
    foreach ($qSC->fetchAll() as $r) {
        $subCur[$r['kind']] = (int)$r['c'];
    }

    $qSP = $pdo->prepare('SELECT kind, COUNT(*) AS c FROM submissions WHERE created_at BETWEEN :s AND :e GROUP BY kind');
    $qSP->execute([':s' => $prevStart, ':e' => $prevEnd]);
    foreach ($qSP->fetchAll() as $r) {
        $subPrev[$r['kind']] = (int)$r['c'];
    }

    $qSD = $pdo->prepare(
        'SELECT DATE(created_at) AS d, kind, COUNT(*) AS c FROM submissions
         WHERE created_at BETWEEN :s AND :e GROUP BY DATE(created_at), kind ORDER BY d ASC'
    );
    $qSD->execute([':s' => $curStart, ':e' => $curEnd]);
    foreach ($qSD->fetchAll() as $r) {
        if (!isset($dailySubs[$r['d']])) {
            $dailySubs[$r['d']] = ['contact' => 0, 'newsletter' => 0, 'community' => 0];
        }
        $dailySubs[$r['d']][$r['kind']] = (int)$r['c'];
    }

    if ($canReadInbox) {
        $recStmt = $pdo->query(
            'SELECT id, kind, ref_code, payload_enc, enc_iv, enc_tag, is_read, status, created_at
             FROM submissions WHERE is_archived = 0 ORDER BY id DESC LIMIT 12'
        );
        foreach ($recStmt->fetchAll() as $row) {
            $plain = decrypt_string((string)$row['payload_enc'], (string)$row['enc_iv'], (string)$row['enc_tag']);
            $data = $plain !== null ? json_decode($plain, true) : [];
            $item = [
                'id' => (int)$row['id'],
                'kind' => $row['kind'],
                'refCode' => $row['ref_code'],
                'isRead' => (bool)$row['is_read'],
                'status' => $row['status'] ?: 'new',
                'createdAt' => $row['created_at'],
                'name' => $data['name'] ?? '',
                'email' => $data['email'] ?? '',
                'type' => $data['type'] ?? '',
                'venture' => $data['venture'] ?? ($data['channel'] ?? ''),
                'excerpt' => mb_substr((string)($data['message'] ?? ''), 0, 120, 'UTF-8'),
            ];
            $recentMessages[] = $item;
            if ($row['kind'] === 'contact' && count($recentEnquiries) < 6) {
                $recentEnquiries[] = $item;
            }
        }
    }
} catch (Throwable) {}

// Build complete continuous daily timeline so charts never have jagged missing dates
$series = [];
$cursor = $startDt->setTime(0, 0, 0);
$limitEnd = $endDt->setTime(0, 0, 0);
$daysCount = 0;
while ($cursor <= $limitEnd && $daysCount < 120) {
    $dStr = $cursor->format('Y-m-d');
    $series[] = [
        'date' => $dStr,
        'label' => $cursor->format('M j'),
        'visitors' => $dailyTraffic[$dStr]['visitors'] ?? 0,
        'unique' => $dailyTraffic[$dStr]['unique'] ?? 0,
        'views' => $dailyTraffic[$dStr]['views'] ?? 0,
        'enquiries' => $dailySubs[$dStr]['contact'] ?? 0,
        'subscribers' => ($dailySubs[$dStr]['newsletter'] ?? 0) + ($dailySubs[$dStr]['community'] ?? 0),
    ];
    $cursor = $cursor->modify('+1 day');
    $daysCount++;
}

// 4. Recent admin activity logs & system status
$recentActivities = [];
try {
    $recentActivities = $pdo->query(
        'SELECT id, event_type, actor, ip_address, details, created_at FROM security_logs ORDER BY id DESC LIMIT 12'
    )->fetchAll();
} catch (Throwable) {}

$mediaCount = 0;
$revisionsCount = 0;
$adminsCount = 0;
try {
    $mediaCount = (int)$pdo->query('SELECT COUNT(*) FROM media_assets')->fetchColumn();
    $revisionsCount = (int)$pdo->query('SELECT COUNT(*) FROM content_revisions')->fetchColumn();
    $adminsCount = (int)$pdo->query('SELECT COUNT(*) FROM admin_users WHERE is_active = 1')->fetchColumn();
} catch (Throwable) {}

$subscribersCur = $subCur['newsletter'] + $subCur['community'];
$subscribersPrev = $subPrev['newsletter'] + $subPrev['community'];
$subscribersAll = $subAll['newsletter'] + $subAll['community'];

json_response([
    'ok' => true,
    'range' => $range,
    'from' => $startDt->format('Y-m-d'),
    'to' => $endDt->format('Y-m-d'),
    'kpis' => [
        'totalVisitors' => ['value' => $traffic['visitors'], 'prev' => $traffic['prevVisitors'], 'delta' => $traffic['visitorsDelta']],
        'uniqueVisitors' => ['value' => $traffic['uniqueVisitors'], 'prev' => $traffic['prevUniqueVisitors'], 'delta' => $traffic['uniqueDelta']],
        'pageViews' => ['value' => $traffic['pageViews'], 'prev' => $traffic['prevPageViews'], 'delta' => $traffic['pageViewsDelta']],
        'publishedPages' => ['value' => $publishedPagesCount, 'total' => $publishedPagesCount],
        'publishedArticles' => ['value' => count($publishedArticles), 'total' => count($storiesList)],
        'totalVentures' => ['value' => count($activeVentures), 'total' => count($venturesList)],
        'totalEnquiries' => ['value' => $subAll['contact'], 'period' => $subCur['contact'], 'prev' => $subPrev['contact'], 'delta' => pct_delta($subCur['contact'], $subPrev['contact'])],
        'newsletterSubscribers' => ['value' => $subscribersAll, 'period' => $subscribersCur, 'prev' => $subscribersPrev, 'delta' => pct_delta($subscribersCur, $subscribersPrev)],
        'unreadMessages' => ['value' => $unreadMessages],
    ],
    'analyticsState' => [
        'hasFirstPartyData' => $traffic['hasData'],
        'totalRecordedEvents' => $traffic['totalRecordedEvents'] ?? 0,
        'ga4Configured' => (bool)preg_match('/^G-[A-Z0-9]{6,14}$/i', $ga4Id),
        'ga4MeasurementId' => $ga4Id,
        'gscConfigured' => $gscToken !== '',
    ],
    'series' => $series,
    'topPages' => $topPages,
    'topVentures' => $topVentures,
    'sources' => $sources,
    'devices' => $devices,
    'geos' => $geos,
    'recentEnquiries' => $recentEnquiries,
    'recentMessages' => array_slice($recentMessages, 0, 6),
    'recentActivities' => $recentActivities,
    'recentPages' => array_slice($recentPages, 0, 6),
    'recentArticles' => array_slice(array_map(fn($s) => [
        'slug' => $s['slug'] ?? '',
        'title' => $s['title'] ?? '',
        'category' => $s['category'] ?? '',
        'status' => $s['status'] ?? 'published',
        'date' => $s['date'] ?? '',
        'author' => $s['author'] ?? 'MACLIEVER Editorial',
    ], $storiesList), 0, 6),
    'status' => [
        'database' => 'Connected',
        'encryption' => preg_match('/^[0-9a-fA-F]{64}$/', (string)(app_env('APP_ENCRYPTION_KEY', '') ?? '')) ? 'AES-256-GCM Active' : 'Dev Key Active',
        'environment' => app_env('APP_ENV', 'local'),
        'https' => is_https_request(),
        'mediaAssets' => $mediaCount,
        'revisions' => $revisionsCount,
        'activeAdmins' => $adminsCount,
    ],
]);
