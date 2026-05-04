<?php
/**
 * Users API — Nexum
 * Hardened: field length limits, URL validation, location_privacy ENUM check
 */

function validateUrl(?string $url): ?string {
    if ($url === null || $url === '') return null;
    if (strlen($url) > 500) return null;
    if (!preg_match('#^https?://#i', $url)) return null;
    $parsed = parse_url($url);
    if (!$parsed || !isset($parsed['host'])) return null;
    return $url;
}

function handleGetPublicProfile(PDO $conn, string $username, ?array $auth = null): void {
    $stmt = $conn->prepare(
        "SELECT id, username, role, bio, avatar_url, reputation,
                location_privacy, location_label, lat, lng, created_at
         FROM users WHERE username = ? AND is_active = 1"
    );
    $stmt->execute([$username]);
    $user = $stmt->fetch();
    if (!$user) respond(['error' => 'User not found'], 404);

    if ($user['location_privacy'] !== 'public') {
        $user['lat'] = null;
        $user['lng'] = null;
    }
    if ($user['location_privacy'] === 'approximate' && $user['lat'] !== null) {
        $user['lat'] = round((float)$user['lat'], 1);
        $user['lng'] = round((float)$user['lng'], 1);
    }
    unset($user['location_privacy']);

    $stats = ['followers' => 0, 'pets' => 0, 'queens' => 0];
    
    $stmtFollowers = $conn->prepare("SELECT COUNT(*) FROM connections WHERE following_id = ? AND status = 'following'");
    $stmtFollowers->execute([$user['id']]);
    $stats['followers'] = (int)$stmtFollowers->fetchColumn();

    if ($user['role'] === 'queen' || $user['role'] === 'king') {
        $stmtPets = $conn->prepare("SELECT COUNT(*) FROM connections WHERE following_id = ? AND status = 'pet'");
        $stmtPets->execute([$user['id']]);
        $stats['pets'] = (int)$stmtPets->fetchColumn();
    } elseif ($user['role'] === 'servant' || $user['role'] === 'maid') {
        $stmtQueens = $conn->prepare("SELECT COUNT(*) FROM connections WHERE follower_id = ? AND status = 'queen'");
        $stmtQueens->execute([$user['id']]);
        $stats['queens'] = (int)$stmtQueens->fetchColumn();
    }
    
    $user['stats'] = $stats;
    $user['my_follow_status'] = 'none';

    if ($auth) {
        $stmtMe = $conn->prepare("SELECT status FROM connections WHERE follower_id = ? AND following_id = ?");
        $stmtMe->execute([$auth['user_id'], $user['id']]);
        $s = $stmtMe->fetchColumn();
        if ($s) $user['my_follow_status'] = $s;
    }

    respond($user);
}

function handleGetUser(PDO $conn, int $id): void {
    $stmt = $conn->prepare(
        "SELECT id, username, role, bio, avatar_url, reputation,
                location_privacy, location_label, lat, lng, created_at
         FROM users WHERE id = ? AND is_active = 1"
    );
    $stmt->execute([$id]);
    $user = $stmt->fetch();
    if (!$user) respond(['error' => 'User not found'], 404);

    // Enforce location privacy server-side
    if ($user['location_privacy'] !== 'public') {
        $user['lat'] = null;
        $user['lng'] = null;
    }
    if ($user['location_privacy'] === 'approximate' && $user['lat'] !== null) {
        $user['lat'] = round((float)$user['lat'], 1);
        $user['lng'] = round((float)$user['lng'], 1);
    }
    // Never return location_privacy setting to other users
    unset($user['location_privacy']);
    respond($user);
}

function handleGetMe(PDO $conn, array $auth): void {
    $stmt = $conn->prepare(
        "SELECT id, username, role, bio, avatar_url, reputation,
                location_privacy, location_label, lat, lng,
                anonymous_mode, public_key, created_at
         FROM users WHERE id = ? AND is_active = 1"
    );
    $stmt->execute([$auth['user_id']]);
    $user = $stmt->fetch();
    if (!$user) respond(['error' => 'Not found'], 404);
    respond($user);
}

function handleUpdateMe(PDO $conn, array $auth, array $body): void {
    $validLocationPrivacy = ['private', 'approximate', 'public'];
    $validRoles           = ['queen', 'king', 'servant', 'maid', 'free'];

    $fields = [];
    $params = [];

    // bio — text, max 500 chars
    if (isset($body['bio'])) {
        $bio = mb_substr(trim($body['bio']), 0, 500);
        $fields[] = "bio = ?";
        $params[] = $bio;
    }

    // avatar_url — must be http/https URL
    if (array_key_exists('avatar_url', $body)) {
        $url = validateUrl($body['avatar_url']);
        $fields[] = "avatar_url = ?";
        $params[] = $url;
    }

    // role — must be in whitelist
    if (isset($body['role'])) {
        $role = in_array($body['role'], $validRoles, true) ? $body['role'] : 'free';
        $fields[] = "role = ?";
        $params[] = $role;
    }

    // location_privacy — must be in whitelist
    if (isset($body['location_privacy'])) {
        $lp = in_array($body['location_privacy'], $validLocationPrivacy, true)
            ? $body['location_privacy'] : 'private';
        $fields[] = "location_privacy = ?";
        $params[] = $lp;
    }

    // location_label — max 100 chars
    if (isset($body['location_label'])) {
        $fields[] = "location_label = ?";
        $params[] = mb_substr(trim($body['location_label']), 0, 100);
    }

    // lat/lng — must be numeric within valid range
    if (isset($body['lat'])) {
        $lat = filter_var($body['lat'], FILTER_VALIDATE_FLOAT);
        if ($lat !== false && $lat >= -90 && $lat <= 90) {
            $fields[] = "lat = ?";
            $params[] = round($lat, 7);
        }
    }
    if (isset($body['lng'])) {
        $lng = filter_var($body['lng'], FILTER_VALIDATE_FLOAT);
        if ($lng !== false && $lng >= -180 && $lng <= 180) {
            $fields[] = "lng = ?";
            $params[] = round($lng, 7);
        }
    }

    // anonymous_mode — boolean
    if (isset($body['anonymous_mode'])) {
        $fields[] = "anonymous_mode = ?";
        $params[] = !empty($body['anonymous_mode']) ? 1 : 0;
    }

    // public_key — E2E key, limit size (P-256 JWK ~300 chars)
    if (isset($body['public_key'])) {
        if (strlen($body['public_key']) <= 1024) {
            $fields[] = "public_key = ?";
            $params[] = $body['public_key'];
        }
    }

    if (!$fields) {
        respond(['error' => 'Nothing to update'], 400);
    }

    $params[] = $auth['user_id'];
    $conn->prepare("UPDATE users SET " . implode(', ', $fields) . " WHERE id = ?")->execute($params);
    respond(['success' => true]);
}

function handleGetPublicUsers(PDO $conn): void {
    $stmt = $conn->query(
        "SELECT id, username, role, avatar_url, reputation,
                location_privacy, location_label, lat, lng
         FROM users
         WHERE is_active = 1 AND location_privacy IN ('public','approximate')
         ORDER BY reputation DESC
         LIMIT 200"
    );
    $users = $stmt->fetchAll();
    foreach ($users as &$u) {
        if ($u['location_privacy'] === 'approximate') {
            $u['lat'] = round((float)($u['lat'] ?? 0), 1);
            $u['lng'] = round((float)($u['lng'] ?? 0), 1);
        }
        unset($u['location_privacy']); // don't expose this field
    }
    respond($users);
}
?>
