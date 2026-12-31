<?php

use Valet\Drivers\BasicValetDriver;

/**
 * Laravel Herd / Valet local driver for MACLIEVER Corporate Portfolio & Encrypted CMS.
 * Serves from project root (bypassing unused legacy public/ folder) and enforces
 * strict path protection for .env, database/, storage/, and internal PHP libraries.
 */
class LocalValetDriver extends BasicValetDriver
{
    public function serves(string $sitePath, string $siteName, string $uri): bool
    {
        return file_exists($sitePath . '/index.html') && is_dir($sitePath . '/api');
    }

    private function isBlockedUri(string $uri): bool
    {
        $clean = strtolower(str_replace('\\', '/', $uri));
        if (str_contains($clean, '..')) {
            return true;
        }
        return (bool)preg_match(
            '#^/(?:\.env|\.git|\.ht(?:access|passwd)|\.user\.ini|php\.ini|\.aistudio(?:/|$)|\.cpanel\.yml|cgi-bin(?:/|$)|localvaletdriver\.php|package(?:-lock)?\.json|tsconfig\.json|vite\.config\.ts|metadata\.json|readme\.md|public(?:/|$)|database(?:/|$)|storage(?:/|$)|api/(?:bootstrap|defaults)\.php)#i',
            $clean
        ) || (bool)preg_match('/\.(?:sql|enc|env|log|bak|ini)$/i', $clean);
    }

    public function isStaticFile(string $sitePath, string $siteName, string $uri)/*: string|false */
    {
        if ($this->isBlockedUri($uri)) {
            return false;
        }
        // Never serve PHP scripts as static downloads
        if (str_ends_with(strtolower($uri), '.php')) {
            return false;
        }

        if ($uri === '' || $uri === '/') {
            return is_file($sitePath . '/index.html') ? $sitePath . '/index.html' : false;
        }

        $trimmed = rtrim($uri, '/');
        // Only serve a directory's index.html directly when the URI ends with a single
        // trailing slash (e.g. /admin/), so non-slashed URLs like /admin fall through to
        // frontControllerPath() and redirect to /admin/ for relative asset resolution.
        if ($trimmed !== '' && $uri === $trimmed . '/' && is_file($indexHtml = $sitePath . $trimmed . '/index.html')) {
            return $indexHtml;
        }

        if ($this->isActualFile($staticFilePath = $sitePath . $uri)) {
            return $staticFilePath;
        }

        return false;
    }

    public function serveStaticFile(string $staticFilePath, string $sitePath, string $siteName, string $uri): void
    {
        if (str_starts_with(strtolower($uri), '/admin/')) {
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            header('Pragma: no-cache');
        }
        parent::serveStaticFile($staticFilePath, $sitePath, $siteName, $uri);
    }

    public function frontControllerPath(string $sitePath, string $siteName, string $uri): ?string
    {
        if ($this->isBlockedUri($uri)) {
            http_response_code(403);
            header('Content-Type: text/plain; charset=utf-8');
            echo 'Forbidden';
            exit;
        }

        $trimmed = rtrim($uri, '/');
        if ($trimmed === '') {
            $indexHtml = $sitePath . '/index.html';
            return is_file($indexHtml) ? $indexHtml : null;
        }
        if (strtolower($trimmed) === '/admin') {
            if ($uri !== '/admin/') {
                $query = !empty($_SERVER['QUERY_STRING']) ? '?' . $_SERVER['QUERY_STRING'] : '';
                header('Location: /admin/' . $query, true, 301);
                exit;
            }
            $adminHtml = $sitePath . '/admin/index.html';
            return is_file($adminHtml) ? $adminHtml : null;
        }
        if (preg_match('#^/api/[a-z0-9_\-]+\.php$#i', $trimmed)) {
            $candidate = $sitePath . $trimmed;
            if ($this->isActualFile($candidate)) {
                $_SERVER['SCRIPT_FILENAME'] = $candidate;
                $_SERVER['SCRIPT_NAME'] = $trimmed;
                $_SERVER['DOCUMENT_ROOT'] = $sitePath;
                return $candidate;
            }
        }

        return null;
    }
}
