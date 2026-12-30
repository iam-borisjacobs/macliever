<?php
declare(strict_types=1);

// Prevent direct HTTP access to bootstrap.php
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'bootstrap.php') {
    http_response_code(403);
    exit('Forbidden');
}

// Never leak PHP warnings/stack traces into JSON API responses
@ini_set('display_errors', '0');
@ini_set('html_errors', '0');

define('APP_ROOT', dirname(__DIR__));
define('VAULT_DIR', APP_ROOT . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'vault');
define('CACHE_DIR', APP_ROOT . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'cache');

function ensure_cache_dir(): bool {
    if (!is_dir(CACHE_DIR)) {
        if (!@mkdir(CACHE_DIR, 0750, true) && !is_dir(CACHE_DIR)) {
            return false;
        }
    }
    $ht = CACHE_DIR . DIRECTORY_SEPARATOR . '.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Require all denied\n");
    }
    return is_writable(CACHE_DIR);
}

function content_cache_path(): string {
    return CACHE_DIR . DIRECTORY_SEPARATOR . 'content_snapshot.json';
}

function write_cache_atomic(string $path, string $content): bool {
    if (!ensure_cache_dir()) {
        return false;
    }
    $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, $content, LOCK_EX) === false) {
        @unlink($tmp);
        return false;
    }
    if (!@rename($tmp, $path)) {
        @copy($tmp, $path);
        @unlink($tmp);
    }
    return true;
}

function invalidate_content_cache(): void {
    $path = content_cache_path();
    if (is_file($path)) {
        @unlink($path);
    }
}

/**
 * RFC 7232 weak/strong ETag matcher (handles Nginx/Cloudflare gzip W/"..." prefix).
 */
function etag_matches(string $etag): bool {
    $raw = trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
    if ($raw === '') {
        return false;
    }
    $norm = static fn(string $t): string => preg_replace('/^W\//', '', trim($t)) ?? trim($t);
    $target = $norm($etag);
    foreach (explode(',', $raw) as $part) {
        $p = trim($part);
        if ($p === '*' || $norm($p) === $target) {
            return true;
        }
    }
    return false;
}

/**
 * Load key=value pairs from .env into a static config array (never echoed).
 */
function app_env(string $key, ?string $default = null): ?string {
    static $vars = null;
    if ($vars === null) {
        $vars = [];
        $envPath = APP_ROOT . DIRECTORY_SEPARATOR . '.env';
        if (is_file($envPath) && is_readable($envPath)) {
            $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                    continue;
                }
                $eq = strpos($trimmed, '=');
                if ($eq === false) {
                    continue;
                }
                $k = trim(substr($trimmed, 0, $eq));
                $v = trim(substr($trimmed, $eq + 1));
                if (
                    (str_starts_with($v, '"') && str_ends_with($v, '"')) ||
                    (str_starts_with($v, "'") && str_ends_with($v, "'"))
                ) {
                    $v = substr($v, 1, -1);
                }
                $vars[$k] = $v;
            }
        }
    }
    if (array_key_exists($key, $vars)) {
        return $vars[$key];
    }
    $sys = getenv($key);
    return $sys !== false ? (string)$sys : $default;
}

/**
 * Security headers for all API endpoints.
 */
function send_api_headers(bool $noStore = true): void {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    header('Cross-Origin-Resource-Policy: same-origin');
    header('X-XSS-Protection: 0');
    if (is_https_request()) {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    }
    header('Content-Type: application/json; charset=utf-8');
    if ($noStore) {
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
    }
}

function json_response(array $payload, int $status = 200, bool $noStore = true): never {
    http_response_code($status);
    send_api_headers($noStore);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): never {
    json_response(array_merge(['ok' => false, 'error' => $message], $extra), $status);
}

function read_json_body(int $maxBytes = 2097152): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > $maxBytes) {
        json_error('Request payload too large.', 413);
    }
    try {
        $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
    } catch (Throwable) {
        json_error('Invalid JSON payload.', 400);
    }
    if (!is_array($data)) {
        json_error('Expected JSON object.', 400);
    }
    return $data;
}

function client_ip(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function client_ip_hash(): string {
    return hash('sha256', client_ip() . '|' . encryption_key_raw());
}

function is_https_request(): bool {
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
        return true;
    }
    return ((int)($_SERVER['SERVER_PORT'] ?? 80)) === 443;
}

/**
 * Start hardened PHP session (HttpOnly, SameSite=Strict, Secure on HTTPS, idle timeout).
 */
function start_secure_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $lifetime = max(300, (int)(app_env('SESSION_LIFETIME', '1800') ?? '1800'));
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.gc_maxlifetime', (string)$lifetime);

    session_name('MACLIEVER_ADM_SID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => is_https_request(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();

    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    // Idle session timeout (default 30m), absolute max lifetime (8h) & user-agent fingerprint enforcement
    if (!empty($_SESSION['admin_id'])) {
        $now = time();
        $lastActive = (int)($_SESSION['last_active'] ?? 0);
        $createdAt = (int)($_SESSION['created_at'] ?? 0);
        $maxAbsolute = max($lifetime, 28800);
        $uaHash = hash('sha256', substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255));
        if (
            ($lastActive > 0 && ($now - $lastActive) > $lifetime) ||
            ($createdAt > 0 && ($now - $createdAt) > $maxAbsolute) ||
            (!empty($_SESSION['ua_hash']) && !hash_equals((string)$_SESSION['ua_hash'], $uaHash))
        ) {
            destroy_admin_session();
            return;
        }
        $_SESSION['last_active'] = $now;
    }
}

function destroy_admin_session(): void {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => (bool)$params['secure'],
            'httponly' => (bool)$params['httponly'],
            'samesite' => $params['samesite'] ?? 'Strict',
        ]);
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}

function role_definitions(): array {
    return [
        'super_admin' => [
            'label' => 'Super Admin',
            'desc' => 'Full platform access including team roles, security, global settings, and all content.',
            'permissions' => ['*'],
        ],
        'content_manager' => [
            'label' => 'Content Manager',
            'desc' => 'Manage all pages, ventures, dispatch articles, media vault, and revisions.',
            'permissions' => ['dashboard', 'analytics', 'pages', 'ventures', 'organization', 'impact', 'dispatch', 'partnerships', 'contact', 'community', 'media', 'revisions', 'search', 'activity'],
        ],
        'communications_manager' => [
            'label' => 'Communications Manager',
            'desc' => 'Manage Dispatch articles, Community Popup, Inbox & Enquiries, Contact, and Media.',
            'permissions' => ['dashboard', 'analytics', 'dispatch', 'community', 'inbox', 'contact', 'media', 'search', 'activity'],
        ],
        'venture_manager' => [
            'label' => 'Venture Manager',
            'desc' => 'Manage Ventures, Organization leadership, Partnerships, and Media assets.',
            'permissions' => ['dashboard', 'analytics', 'ventures', 'organization', 'partnerships', 'media', 'search', 'activity'],
        ],
        'hr_manager' => [
            'label' => 'HR Manager',
            'desc' => 'Manage Organization leadership, Partnerships & Careers, and Inbox enquiries.',
            'permissions' => ['dashboard', 'organization', 'partnerships', 'inbox', 'media', 'search', 'activity'],
        ],
        'analyst' => [
            'label' => 'Analyst',
            'desc' => 'Read-only access to Dashboard Overview, Website Analytics, Activity Logs, and Search.',
            'permissions' => ['dashboard', 'analytics', 'search', 'activity'],
        ],
    ];
}

function role_permissions(string $role): array {
    $defs = role_definitions();
    return $defs[$role]['permissions'] ?? ['dashboard'];
}

function admin_has_permission(array $admin, string $permission): bool {
    $perms = role_permissions((string)($admin['role'] ?? 'super_admin'));
    return in_array('*', $perms, true) || in_array($permission, $perms, true);
}

function section_permission_key(string $sectionKey): string {
    return match ($sectionKey) {
        'home', 'about', 'operating_model' => 'pages',
        'organization' => 'organization',
        'ventures' => 'ventures',
        'impact' => 'impact',
        'dispatch' => 'dispatch',
        'partnerships' => 'partnerships',
        'contact' => 'contact',
        'community' => 'community',
        'global' => 'settings',
        default => 'pages',
    };
}

function require_admin_auth(): array {
    start_secure_session();
    if (empty($_SESSION['admin_id']) || empty($_SESSION['admin_username'])) {
        json_error('Authentication required.', 401);
    }
    $role = (string)($_SESSION['admin_role'] ?? 'super_admin');
    $displayName = (string)($_SESSION['admin_display_name'] ?? $_SESSION['admin_username']);
    try {
        $pdo = db();
        $stmt = $pdo->prepare('SELECT id, username, display_name, email, role, is_active FROM admin_users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => (int)$_SESSION['admin_id']]);
        $row = $stmt->fetch();
        if (!$row || (int)($row['is_active'] ?? 1) !== 1) {
            destroy_admin_session();
            json_error('Administrator account is inactive or no longer valid.', 401);
        }
        $role = (string)($row['role'] ?: 'super_admin');
        $displayName = (string)($row['display_name'] ?: $row['username']);
        $_SESSION['admin_role'] = $role;
        $_SESSION['admin_display_name'] = $displayName;
        $_SESSION['admin_username'] = (string)$row['username'];
        $_SESSION['admin_email'] = (string)$row['email'];
    } catch (Throwable) {
        // Fallback smoothly if new RBAC columns are not yet migrated
    }
    return [
        'id' => (int)$_SESSION['admin_id'],
        'username' => (string)$_SESSION['admin_username'],
        'displayName' => $displayName,
        'email' => (string)($_SESSION['admin_email'] ?? ''),
        'role' => $role,
        'permissions' => role_permissions($role),
    ];
}

function require_permission(string $permission): array {
    $admin = require_admin_auth();
    if (!admin_has_permission($admin, $permission)) {
        json_error('You do not have permission to perform this action.', 403);
    }
    return $admin;
}

function require_same_origin(): void {
    $origin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin === '') {
        return;
    }
    if (strtolower($origin) === 'null') {
        json_error('Cross-origin requests are not permitted.', 403);
    }
    $originHost = strtolower((string)(parse_url($origin, PHP_URL_HOST) ?? ''));
    $originPort = parse_url($origin, PHP_URL_PORT);
    $serverHostHeader = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? '')));
    $serverHost = $serverHostHeader;
    $serverPort = null;
    if (str_contains($serverHostHeader, ':')) {
        [$hPart, $pPart] = explode(':', $serverHostHeader, 2);
        $serverHost = $hPart;
        $serverPort = ctype_digit($pPart) ? (int)$pPart : null;
    }
    if ($originHost === '' || $serverHost === '' || !hash_equals($serverHost, $originHost)) {
        json_error('Cross-origin request rejected.', 403);
    }
    if ($originPort !== null && $serverPort !== null && (int)$originPort !== $serverPort) {
        json_error('Cross-origin port mismatch rejected.', 403);
    }
}

function require_csrf(): void {
    require_same_origin();
    start_secure_session();
    $token = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = (string)($_SESSION['csrf_token'] ?? '');
    if ($token === '' || $expected === '' || !hash_equals($expected, $token)) {
        json_error('Invalid or expired security token. Please refresh and try again.', 403);
    }
}

function get_idempotency_key(?array $body = null): ?string {
    $raw = trim((string)($_SERVER['HTTP_IDEMPOTENCY_KEY'] ?? ($body['idempotencyKey'] ?? '')));
    if ($raw === '' || !preg_match('/^[A-Za-z0-9._\-:]{8,128}$/', $raw)) {
        return null;
    }
    return $raw;
}

/**
 * Constant-time dummy password hash used when an unknown username is submitted,
 * preventing timing side-channel user enumeration during login.
 */
function dummy_password_hash(): string {
    static $dummy = null;
    if ($dummy === null) {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        $dummy = password_hash('MACLIEVER_DUMMY_TIMING_GUARD_!9#', $algo);
    }
    return $dummy;
}

/**
 * Native PDO MySQL connection with strict prepared statements (SQLi-proof).
 */
function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $host = app_env('DB_HOST', '127.0.0.1') ?? '127.0.0.1';
    $port = app_env('DB_PORT', '3306') ?? '3306';
    $name = app_env('DB_NAME', 'macliever_cms') ?? 'macliever_cms';
    $user = app_env('DB_USER', 'root') ?? 'root';
    $pass = app_env('DB_PASS', '') ?? '';

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
    } catch (Throwable $e) {
        $detail = (app_env('APP_ENV', 'production') === 'local') ? ' (' . $e->getMessage() . ')' : '';
        json_error('Database connection unavailable. Verify MySQL credentials in .env.' . $detail, 503);
    }
    return $pdo;
}

/**
 * AES-256-GCM authenticated encryption at rest (vault media, TOTP secrets, inbox PII).
 */
function encryption_key_raw(): string {
    $hex = trim((string)(app_env('APP_ENCRYPTION_KEY', '') ?? ''));
    if (preg_match('/^[0-9a-fA-F]{64}$/', $hex)) {
        $raw = hex2bin($hex);
        if ($raw !== false && strlen($raw) === 32) {
            return $raw;
        }
    }
    // Fail closed in production if key is missing/invalid; derive deterministic local key only in local dev
    if (app_env('APP_ENV', 'production') !== 'local') {
        json_error('Server encryption key is not configured. Set a 64-char hex APP_ENCRYPTION_KEY in .env.', 500);
    }
    return hash('sha256', 'macliever-local-dev-key|' . APP_ROOT, true);
}

function encrypt_bytes(string $plaintext): array {
    $iv = random_bytes(12); // 96-bit GCM nonce
    $tag = '';
    $ciphertext = openssl_encrypt(
        $plaintext,
        'aes-256-gcm',
        encryption_key_raw(),
        OPENSSL_RAW_DATA,
        $iv,
        $tag,
        '',
        16
    );
    if ($ciphertext === false || strlen($tag) !== 16) {
        throw new RuntimeException('AES-256-GCM encryption failed.');
    }
    return [
        'ciphertext' => $ciphertext,
        'iv' => base64_encode($iv),
        'tag' => base64_encode($tag),
    ];
}

function decrypt_bytes(string $ciphertext, string $ivB64, string $tagB64): ?string {
    $iv = base64_decode($ivB64, true);
    $tag = base64_decode($tagB64, true);
    if ($iv === false || $tag === false || strlen($iv) !== 12 || strlen($tag) !== 16) {
        return null;
    }
    $plain = openssl_decrypt(
        $ciphertext,
        'aes-256-gcm',
        encryption_key_raw(),
        OPENSSL_RAW_DATA,
        $iv,
        $tag
    );
    return $plain === false ? null : $plain;
}

function encrypt_string(string $plaintext): array {
    $enc = encrypt_bytes($plaintext);
    return [
        'data' => base64_encode($enc['ciphertext']),
        'iv' => $enc['iv'],
        'tag' => $enc['tag'],
    ];
}

function decrypt_string(string $dataB64, string $ivB64, string $tagB64): ?string {
    $raw = base64_decode($dataB64, true);
    if ($raw === false) {
        return null;
    }
    return decrypt_bytes($raw, $ivB64, $tagB64);
}

/**
 * Audit trail logger.
 */
function log_security_event(PDO $pdo, string $eventType, ?string $actor = null, string $details = ''): void {
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO security_logs (event_type, actor, ip_address, user_agent, details)
             VALUES (:event_type, :actor, :ip, :ua, :details)'
        );
        $stmt->execute([
            ':event_type' => substr($eventType, 0, 64),
            ':actor' => $actor !== null ? substr($actor, 0, 64) : null,
            ':ip' => client_ip(),
            ':ua' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 250),
            ':details' => substr($details, 0, 490),
        ]);
    } catch (Throwable) {
        // Never crash primary request if logging table is not yet created
    }
}

/**
 * Strict anti-injection input sanitizers.
 */
function sanitize_text(mixed $val, int $maxLen = 4000, bool $multiline = false): string {
    if (!is_scalar($val)) {
        return '';
    }
    $s = (string)$val;
    // Strip null bytes and dangerous control characters
    $s = str_replace("\0", '', $s);
    if ($multiline) {
        $s = str_replace(["\r\n", "\r"], "\n", $s);
        $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '';
    } else {
        $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '';
    }
    $s = trim($s);
    if (mb_strlen($s, 'UTF-8') > $maxLen) {
        $s = mb_substr($s, 0, $maxLen, 'UTF-8');
    }
    return $s;
}

function sanitize_url(mixed $val, string $fallback = ''): string {
    $s = sanitize_text($val, 600, false);
    if ($s === '') {
        return $fallback;
    }
    // Strictly allow safe internal hash routes, safe relative asset/API paths, https/http, mailto
    if (preg_match('/^#\/[A-Za-z0-9\/_\-#]*$/', $s)) {
        return $s;
    }
    if (preg_match('/^\/(src\/assets\/[A-Za-z0-9\/_.\-]+|api\/file\.php\?id=[0-9a-f]{32})$/', $s)) {
        return $s;
    }
    if (preg_match('/^mailto:[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/i', $s)) {
        return $s;
    }
    if (preg_match('/^https?:\/\/[^\s<>"\'`]+$/i', $s)) {
        return $s;
    }
    return $fallback;
}

function sanitize_youtube_id(mixed $val, string $fallback = 'M7lc1UVf-VE'): string {
    $s = sanitize_text($val, 200, false);
    if ($s === '') {
        return $fallback;
    }
    // Allow pasting full YouTube URL or raw video ID
    if (preg_match('/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i', $s, $m)) {
        return $m[1];
    }
    if (preg_match('/^[A-Za-z0-9_-]{6,20}$/', $s)) {
        return $s;
    }
    return $fallback;
}

/**
 * Safely sanitize a Google Maps or OpenStreetMap embed URL (also accepts pasting full <iframe> snippet).
 */
function sanitize_map_embed(mixed $val): string {
    $s = sanitize_text($val, 2200, false);
    if ($s === '') {
        return '';
    }
    if (preg_match('/src\s*=\s*["\']([^"\']+)["\']/i', $s, $m)) {
        $s = trim(html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }
    if (!preg_match('/^https:\/\/[^\s<>"\'`]+$/i', $s)) {
        return '';
    }
    $host = strtolower((string)(parse_url($s, PHP_URL_HOST) ?? ''));
    $allowedHosts = ['www.google.com', 'maps.google.com', 'google.com', 'www.openstreetmap.org'];
    if (!in_array($host, $allowedHosts, true)) {
        return '';
    }
    return $s;
}

function sanitize_rich_html(mixed $val, int $maxLen = 20000): string {
    $s = sanitize_text($val, $maxLen, true);
    if ($s === '') {
        return '';
    }
    // Strip script/style/iframe/object/svg/form blocks completely before tag allowlisting
    $s = preg_replace('/<(script|style|iframe|object|embed|svg|math|form|input|textarea|button)\b[^>]*>[\s\S]*?<\/\1>/i', '', $s) ?? '';
    $s = strip_tags($s, '<p><br><strong><b><em><i><u><h2><h3><h4><ul><ol><li><blockquote><a>');
    // Sanitize attributes on remaining tags: ONLY safe href on <a>, strip all other attributes (on*, style, etc.)
    $s = preg_replace_callback('/<(\/?)([a-z0-9]+)([^>]*)>/i', function (array $m): string {
        $closing = $m[1] === '/';
        $tag = strtolower($m[2]);
        if ($closing) {
            return "</{$tag}>";
        }
        if ($tag === 'a') {
            $href = '';
            if (preg_match('/href\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))/i', $m[3], $hm)) {
                $rawHref = html_entity_decode($hm[1] !== '' ? $hm[1] : ($hm[2] !== '' ? $hm[2] : $hm[3]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                $href = sanitize_url($rawHref, '');
            }
            if ($href === '') {
                return '<a>';
            }
            $escaped = htmlspecialchars($href, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $target = str_starts_with($href, 'http') ? ' target="_blank" rel="noopener noreferrer"' : '';
            return "<a href=\"{$escaped}\"{$target}>";
        }
        return $tag === 'br' ? '<br>' : "<{$tag}>";
    }, $s) ?? '';
    return trim($s);
}

/**
 * Recursively sanitize an arbitrary CMS JSON section structure.
 */
function sanitize_cms_value(mixed $value, string $keyHint = '', int $depth = 0): mixed {
    if ($depth > 8) {
        return '';
    }
    if (is_bool($value)) {
        return $value;
    }
    if (is_int($value) || is_float($value)) {
        return is_finite((float)$value) ? $value : 0;
    }
    if (is_string($value)) {
        $lk = strtolower($keyHint);
        if (str_contains($lk, 'youtube')) {
            return sanitize_youtube_id($value);
        }
        if (str_contains($lk, 'mapembed')) {
            return sanitize_map_embed($value);
        }
        if ($lk === 'gscverificationmeta') {
            $rawGsc = trim($value);
            if (preg_match('/content\s*=\s*["\']([^"\']+)["\']/i', $rawGsc, $m)) {
                $rawGsc = trim($m[1]);
            }
            return preg_replace('/[^A-Za-z0-9_\-]/', '', $rawGsc) ?? '';
        }
        if (str_ends_with($lk, 'html') || $lk === 'bodyhtml' || $lk === 'fullcontenthtml') {
            return sanitize_rich_html($value);
        }
        if (
            $lk === 'url' || $lk === 'href' || $lk === 'image' || $lk === 'pdf' ||
            str_ends_with($lk, 'url') || str_ends_with($lk, 'href') ||
            str_ends_with($lk, 'image') || str_ends_with($lk, 'photo') ||
            str_ends_with($lk, 'pdf') || str_ends_with($lk, 'logo') ||
            str_ends_with($lk, 'banner')
        ) {
            return sanitize_url($value, '');
        }
        $multiline = (
            str_contains($lk, 'note') || str_contains($lk, 'bio') ||
            str_contains($lk, 'desc') || str_contains($lk, 'copy') ||
            str_contains($lk, 'body') || str_contains($lk, 'paragraph') ||
            str_contains($lk, 'summary') || str_contains($lk, 'excerpt') ||
            str_contains($lk, 'more') || str_contains($lk, 'quote') ||
            str_contains($lk, 'preview') || str_contains($lk, 'prose') ||
            str_contains($lk, 'lead') || str_contains($lk, 'box') ||
            str_contains($lk, 'template') || str_contains($lk, 'milestone') ||
            str_contains($lk, 'message')
        );
        return sanitize_text($value, $multiline ? 12000 : 1200, $multiline);
    }
    if (is_array($value)) {
        $isList = array_is_list($value);
        $out = [];
        $count = 0;
        foreach ($value as $k => $v) {
            if (++$count > 120) {
                break; // Guard against oversized array DoS
            }
            if ($isList) {
                $out[] = sanitize_cms_value($v, $keyHint, $depth + 1);
            } else {
                $cleanKey = preg_replace('/[^A-Za-z0-9_\-]/', '', (string)$k) ?? '';
                if ($cleanKey === '' || strlen($cleanKey) > 64) {
                    continue;
                }
                $out[$cleanKey] = sanitize_cms_value($v, $cleanKey, $depth + 1);
            }
        }
        return $out;
    }
    return '';
}

/**
 * Pure PHP RFC 6238 TOTP 2FA helpers (compatible with Google Authenticator / Authy).
 */
function totp_base32_encode(string $bytes): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    for ($i = 0, $len = strlen($bytes); $i < $len; $i++) {
        $bits .= str_pad(decbin(ord($bytes[$i])), 8, '0', STR_PAD_LEFT);
    }
    $out = '';
    for ($i = 0, $len = strlen($bits); $i < $len; $i += 5) {
        $chunk = str_pad(substr($bits, $i, 5), 5, '0', STR_PAD_RIGHT);
        $out .= $alphabet[bindec($chunk)];
    }
    return $out;
}

function totp_base32_decode(string $b32): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $b32 = strtoupper(preg_replace('/[^A-Z2-7]/', '', $b32) ?? '');
    $bits = '';
    for ($i = 0, $len = strlen($b32); $i < $len; $i++) {
        $pos = strpos($alphabet, $b32[$i]);
        if ($pos === false) continue;
        $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
    }
    $bytes = '';
    for ($i = 0, $len = strlen($bits); $i + 8 <= $len; $i += 8) {
        $bytes .= chr(bindec(substr($bits, $i, 8)));
    }
    return $bytes;
}

function totp_generate_secret(): string {
    return totp_base32_encode(random_bytes(20));
}

function totp_code_at(string $secretB32, int $timeSlice): string {
    $secretKey = totp_base32_decode($secretB32);
    $time = pack('N*', 0) . pack('N*', $timeSlice);
    $hmac = hash_hmac('sha1', $time, $secretKey, true);
    $offset = ord(substr($hmac, -1)) & 0x0F;
    $part = substr($hmac, $offset, 4);
    $value = unpack('N', $part)[1] & 0x7FFFFFFF;
    return str_pad((string)($value % 1000000), 6, '0', STR_PAD_LEFT);
}

function totp_match_slice(string $secretB32, string $code, int $window = 1): ?int {
    $clean = preg_replace('/\D/', '', $code) ?? '';
    if (strlen($clean) !== 6) {
        return null;
    }
    $nowSlice = (int)floor(time() / 30);
    for ($i = -$window; $i <= $window; $i++) {
        $slice = $nowSlice + $i;
        if (hash_equals(totp_code_at($secretB32, $slice), $clean)) {
            return $slice;
        }
    }
    return null;
}

function totp_verify(string $secretB32, string $code, int $window = 1): bool {
    return totp_match_slice($secretB32, $code, $window) !== null;
}

/**
 * Atomic, concurrency-safe brute-force IP rate limiter (uses MySQL NOW() exclusively
 * to prevent PHP/DB timezone drift and race-condition counter resets).
 */
function check_ip_rate_limit(PDO $pdo, int $maxAttempts = 6, int $lockMinutes = 15): void {
    $ipHash = client_ip_hash();
    $stmt = $pdo->prepare(
        'SELECT attempts, TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS remaining_sec
         FROM login_rate_limits
         WHERE ip_hash = :h'
    );
    $stmt->execute([':h' => $ipHash]);
    $row = $stmt->fetch();
    if ($row && $row['remaining_sec'] !== null && (int)$row['remaining_sec'] > 0) {
        $mins = max(1, (int)ceil(((int)$row['remaining_sec']) / 60));
        json_error("Too many failed attempts. Try again in {$mins} minute(s).", 429);
    }
}

function record_failed_ip_attempt(PDO $pdo, int $maxAttempts = 6, int $lockMinutes = 15): void {
    $ipHash = client_ip_hash();
    $max = max(1, $maxAttempts);
    $lockSec = max(60, $lockMinutes * 60);
    $initLock = ($max <= 1) ? $lockSec : 0;

    $upsert = $pdo->prepare(
        'INSERT INTO login_rate_limits (ip_hash, attempts, first_attempt_at, locked_until)
         VALUES (:h, 1, NOW(), IF(:initLock > 0, DATE_ADD(NOW(), INTERVAL :initLock2 SECOND), NULL))
         ON DUPLICATE KEY UPDATE
           locked_until = IF(
             IF(TIMESTAMPDIFF(SECOND, first_attempt_at, NOW()) > 900 OR (locked_until IS NOT NULL AND locked_until <= NOW()), 1, attempts + 1) >= :max1,
             DATE_ADD(NOW(), INTERVAL :lockSec SECOND),
             IF(locked_until IS NOT NULL AND locked_until <= NOW(), NULL, locked_until)
           ),
           attempts = IF(TIMESTAMPDIFF(SECOND, first_attempt_at, NOW()) > 900 OR (locked_until IS NOT NULL AND locked_until <= NOW()), 1, attempts + 1),
           first_attempt_at = IF(TIMESTAMPDIFF(SECOND, first_attempt_at, NOW()) > 900 OR (locked_until IS NOT NULL AND locked_until <= NOW()), NOW(), first_attempt_at)'
    );
    $upsert->execute([
        ':h' => $ipHash,
        ':initLock' => $initLock,
        ':initLock2' => $initLock,
        ':max1' => $max,
        ':lockSec' => $lockSec,
    ]);
}

function clear_ip_rate_limit(PDO $pdo): void {
    $stmt = $pdo->prepare('DELETE FROM login_rate_limits WHERE ip_hash = :h');
    $stmt->execute([':h' => client_ip_hash()]);
}

/**
 * Valid CMS section keys allowlist.
 */
function valid_section_keys(): array {
    return [
        'global',
        'community',
        'home',
        'about',
        'operating_model',
        'organization',
        'ventures',
        'impact',
        'dispatch',
        'partnerships',
        'contact',
    ];
}
