<?php
/**
 * Nexum Backend — Main Router
 * Security hardened: CORS, headers, DB guard, no path leak in 404
 */

// Route static files directly if running via PHP built-in server
if (php_sapi_name() === 'cli-server') {
    $path = realpath(__DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
    if ($path && is_file($path)) {
        return false;
    }
}

// ── Security Headers ────────────────────────────────────────────────────────
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");
header("Referrer-Policy: strict-origin-when-cross-origin");
header("Content-Security-Policy: default-src 'none'");
header("Content-Type: application/json; charset=UTF-8");

// ── CORS ─────────────────────────────────────────────────────────────────────
$allowedOrigins = array_filter(array_map('trim', explode(',',
    getenv('NEXUM_ALLOWED_ORIGINS') ?: 'http://localhost:5173'
)));
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header("Vary: Origin");
}
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Max-Age: 3600");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit();
}

// ── Bootstrap ────────────────────────────────────────────────────────────────
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/jwt.php';

$db   = new Database();
$conn = $db->getConnection();

// Guard: if DB connection failed, return 503 without leaking details
if (!$conn) {
    http_response_code(503);
    echo json_encode(['error' => 'Service temporarily unavailable'], JSON_UNESCAPED_UNICODE);
    exit();
}

$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri    = preg_replace('#^/backend#', '', $uri); // strip prefix safely
$method = $_SERVER['REQUEST_METHOD'];

// Parse JSON body — cap at 64 KB to prevent DoS
$rawBody = file_get_contents('php://input', false, null, 0, 65536);
$body    = json_decode($rawBody, true) ?? [];
if (empty($body) && !empty($_POST)) {
    $body = $_POST;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function respond(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit();
}

function requireAuth(): array {
    $payload = JWTHandler::fromHeader();
    if (!$payload) {
        respond(['error' => 'Unauthorized', 'error_ar' => 'غير مصرح'], 401);
    }
    return $payload;
}

// ── Rate-limit helper (file-based, simple sliding window) ────────────────────
function rateLimit(string $key, int $maxHits, int $windowSec): void {
    $dir  = sys_get_temp_dir() . '/nexum_rl';
    if (!is_dir($dir)) mkdir($dir, 0700, true);

    $file = $dir . '/' . preg_replace('/[^a-z0-9_]/', '_', $key) . '.json';
    $now  = time();
    $data = [];

    if (file_exists($file)) {
        $data = json_decode(file_get_contents($file), true) ?? [];
    }

    // Keep only hits within the window
    $data = array_filter($data, fn($t) => $t > $now - $windowSec);

    if (count($data) >= $maxHits) {
        respond(['error' => 'Too many requests. Try again later.', 'error_ar' => 'طلبات كثيرة جداً. حاول لاحقاً.'], 429);
    }

    $data[] = $now;
    file_put_contents($file, json_encode(array_values($data)), LOCK_EX);
}

function clientIp(): string {
    // X-Forwarded-For only trusted if behind a known proxy
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

// ── ROUTES ───────────────────────────────────────────────────────────────────

// Auth
if ($uri === '/api/auth/register' && $method === 'POST') {
    rateLimit('register_' . clientIp(), 5, 300); // 5 registrations per 5 min per IP
    require_once __DIR__ . '/api/auth.php';
    handleRegister($conn, $body);
}
if ($uri === '/api/auth/login' && $method === 'POST') {
    rateLimit('login_' . clientIp(), 10, 60); // 10 attempts per minute per IP
    require_once __DIR__ . '/api/auth.php';
    handleLogin($conn, $body);
}

// Users
if (preg_match('#^/api/users/profile/([^/]+)$#', $uri, $m) && $method === 'GET') {
    $auth = JWTHandler::fromHeader();
    require_once __DIR__ . '/api/users.php';
    handleGetPublicProfile($conn, urldecode($m[1]), $auth ?: null);
}
if (preg_match('#^/api/users/(\d+)$#', $uri, $m) && $method === 'GET') {
    require_once __DIR__ . '/api/users.php';
    handleGetUser($conn, (int)$m[1]);
}
if ($uri === '/api/users/me' && $method === 'GET') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/users.php';
    handleGetMe($conn, $auth);
}
if ($uri === '/api/users/me' && $method === 'PUT') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/users.php';
    handleUpdateMe($conn, $auth, $body);
}
if ($uri === '/api/users/public' && $method === 'GET') {
    require_once __DIR__ . '/api/users.php';
    handleGetPublicUsers($conn);
}

// Posts
if ($uri === '/api/posts' && $method === 'GET') {
    require_once __DIR__ . '/api/posts.php';
    handleGetPosts($conn);
}
if ($uri === '/api/posts' && $method === 'POST') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/posts.php';
    handleCreatePost($conn, $auth, $body);
}
if (preg_match('#^/api/posts/user/([^/]+)$#', $uri, $m) && $method === 'GET') {
    require_once __DIR__ . '/api/posts.php';
    handleGetUserPosts($conn, urldecode($m[1]));
}
if (preg_match('#^/api/posts/(\d+)/react$#', $uri, $m) && $method === 'POST') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/posts.php';
    handleReactPost($conn, $auth, (int)$m[1], $body);
}

// Messages
if ($uri === '/api/messages' && $method === 'POST') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/messages.php';
    handleSendMessage($conn, $auth, $body);
}
if ($uri === '/api/messages/conversations' && $method === 'GET') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/messages.php';
    handleGetConversations($conn, $auth);
}
if (preg_match('#^/api/messages/user/(\d+)$#', $uri, $m) && $method === 'GET') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/messages.php';
    handleGetMessagesUser($conn, $auth, (int)$m[1]);
}
if (preg_match('#^/api/messages/room/(\d+)$#', $uri, $m) && $method === 'GET') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/messages.php';
    handleGetMessagesRoom($conn, $auth, (int)$m[1]);
}

// Rooms
if ($uri === '/api/rooms' && $method === 'GET') {
    $auth = requireAuth(); // rooms require auth now
    require_once __DIR__ . '/api/rooms.php';
    handleGetRooms($conn);
}
if ($uri === '/api/rooms' && $method === 'POST') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/rooms.php';
    handleCreateRoom($conn, $auth, $body);
}

// Events
if ($uri === '/api/events' && $method === 'GET') {
    require_once __DIR__ . '/api/events.php';
    handleGetEvents($conn);
}

// Connections
if ($uri === '/api/connections/follow' && $method === 'POST') {
    $auth = requireAuth();
    require_once __DIR__ . '/api/connections.php';
    handleFollow($conn, $auth, $body);
}

// ── 404 — DO NOT leak $uri ───────────────────────────────────────────────────
respond(['error' => 'Not Found'], 404);
?>
