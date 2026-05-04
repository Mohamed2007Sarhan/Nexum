<?php
/**
 * Posts API — Nexum
 * Hardened: content length limit, ENUM validation, URL validation, XSS prevention
 */

// Allowed ENUM values
const VALID_POST_TYPES  = ['regular', 'ritual', 'announcement', 'event'];
const VALID_VISIBILITIES = ['public', 'followers', 'private'];

function validateUrl(?string $url): ?string {
    if ($url === null || $url === '') return null;
    // Only allow http/https URLs, max 500 chars, no data: or javascript:
    if (strlen($url) > 500) return null;
    if (!preg_match('#^https?://#i', $url)) return null;
    $parsed = parse_url($url);
    if (!$parsed || !isset($parsed['host'])) return null;
    return $url;
}

function handleGetPosts(PDO $conn): void {
    $stmt = $conn->query("
        SELECT p.id, p.content, p.post_type, p.visibility, p.image_url, p.created_at,
               u.username, u.role, u.avatar_url, u.anonymous_mode
        FROM posts p
        JOIN users u ON p.user_id = u.id
        WHERE p.visibility = 'public' AND u.is_active = 1
        ORDER BY p.created_at DESC
        LIMIT 50
    ");
    $posts = $stmt->fetchAll();

    if ($posts) {
        $postIds = array_column($posts, 'id');
        $inParams = str_repeat('?,', count($postIds) - 1) . '?';
        $reactStmt = $conn->prepare("
            SELECT post_id, reaction, COUNT(*) as count 
            FROM post_reactions 
            WHERE post_id IN ($inParams)
            GROUP BY post_id, reaction
        ");
        $reactStmt->execute($postIds);
        $allReactions = $reactStmt->fetchAll();

        $grouped = [];
        foreach ($allReactions as $r) {
            $grouped[$r['post_id']][$r['reaction']] = (int)$r['count'];
        }

        foreach ($posts as &$p) {
            $p['reactions'] = $grouped[$p['id']] ?? [];
            if ($p['anonymous_mode']) {
                $p['username']   = 'Anonymous';
                $p['avatar_url'] = null;
            }
            unset($p['anonymous_mode']);
        }
    }
    respond($posts);
}

function handleGetUserPosts(PDO $conn, string $username): void {
    $stmt = $conn->prepare("
        SELECT p.id, p.content, p.post_type, p.visibility, p.image_url, p.created_at,
               u.username, u.role, u.avatar_url, u.anonymous_mode
        FROM posts p
        JOIN users u ON p.user_id = u.id
        WHERE u.username = ? AND p.visibility IN ('public', 'followers') AND u.is_active = 1
        ORDER BY p.created_at DESC
        LIMIT 50
    ");
    $stmt->execute([$username]);
    $posts = $stmt->fetchAll();

    if ($posts) {
        $postIds = array_column($posts, 'id');
        $inParams = str_repeat('?,', count($postIds) - 1) . '?';
        $reactStmt = $conn->prepare("
            SELECT post_id, reaction, COUNT(*) as count 
            FROM post_reactions 
            WHERE post_id IN ($inParams)
            GROUP BY post_id, reaction
        ");
        $reactStmt->execute($postIds);
        $allReactions = $reactStmt->fetchAll();

        $grouped = [];
        foreach ($allReactions as $r) {
            $grouped[$r['post_id']][$r['reaction']] = (int)$r['count'];
        }

        foreach ($posts as &$p) {
            $p['reactions'] = $grouped[$p['id']] ?? [];
            if ($p['anonymous_mode']) {
                $p['username']   = 'Anonymous';
                $p['avatar_url'] = null;
            }
            unset($p['anonymous_mode']);
        }
    }
    respond($posts);
}

function handleCreatePost(PDO $conn, array $auth, array $body): void {
    $content = trim($body['content'] ?? '');

    // Length limits
    if (!$content) {
        respond(['error' => 'Content required', 'error_ar' => 'المحتوى مطلوب'], 400);
    }
    if (mb_strlen($content) > 2000) {
        respond(['error' => 'Content too long (max 2000 characters)', 'error_ar' => 'المحتوى طويل جداً (الحد 2000 حرف)'], 422);
    }

    // ENUM validation
    $type = $body['post_type'] ?? 'regular';
    if (!in_array($type, VALID_POST_TYPES, true)) $type = 'regular';

    $visibility = $body['visibility'] ?? 'public';
    if (!in_array($visibility, VALID_VISIBILITIES, true)) $visibility = 'public';

    // URL validation
    $imageUrl = validateUrl($body['image_url'] ?? null);

    $stmt = $conn->prepare(
        "INSERT INTO posts (user_id, content, post_type, visibility, image_url) VALUES (?, ?, ?, ?, ?)"
    );
    $stmt->execute([$auth['user_id'], $content, $type, $visibility, $imageUrl]);

    $conn->prepare("UPDATE users SET reputation = reputation + 5 WHERE id = ?")->execute([$auth['user_id']]);

    respond(['success' => true, 'post_id' => (int)$conn->lastInsertId()]);
}

function handleReactPost(PDO $conn, array $auth, int $postId, array $body): void {
    // Verify post exists
    $check = $conn->prepare("SELECT id FROM posts WHERE id = ?");
    $check->execute([$postId]);
    if (!$check->fetch()) {
        respond(['error' => 'Post not found'], 404);
    }

    $reaction       = $body['reaction'] ?? 'heart';
    $validReactions = ['bow', 'loyalty', 'crown', 'heart', 'worship'];
    if (!in_array($reaction, $validReactions, true)) $reaction = 'heart';

    $stmt = $conn->prepare(
        "INSERT INTO post_reactions (post_id, user_id, reaction)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE reaction = VALUES(reaction)"
    );
    $stmt->execute([$postId, $auth['user_id'], $reaction]);

    // Give +2 reputation to the post owner (only if reaction was new)
    if ($conn->rowCount() === 1) {
        $conn->prepare(
            "UPDATE users u JOIN posts p ON p.user_id = u.id
             SET u.reputation = u.reputation + 2 WHERE p.id = ?"
        )->execute([$postId]);
    }

    respond(['success' => true]);
}
?>
