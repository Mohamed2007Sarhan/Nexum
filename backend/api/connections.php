<?php
/**
 * Connections API — Nexum
 * Hardened: target existence check, self-follow prevention, status whitelist
 */

function handleFollow(PDO $conn, array $auth, array $body): void {
    $targetId = isset($body['following_id']) ? (int)$body['following_id'] : null;
    $status   = $body['status'] ?? 'following';

    if (!$targetId) {
        respond(['error' => 'Target user required'], 400);
    }
    if ($targetId === (int)$auth['user_id']) {
        respond(['error' => 'Cannot follow yourself', 'error_ar' => 'لا يمكنك متابعة نفسك'], 400);
    }

    // Validate status
    $validStatus = ['following', 'loyal', 'devoted', 'pet', 'queen', 'king', 'maid', 'servant', 'ignored', 'none'];
    if (!in_array($status, $validStatus, true)) $status = 'following';

    // Verify target user exists
    $check = $conn->prepare("SELECT id FROM users WHERE id = ? AND is_active = 1");
    $check->execute([$targetId]);
    if (!$check->fetch()) {
        respond(['error' => 'User not found'], 404);
    }

    if ($status === 'none') {
        $stmt = $conn->prepare("DELETE FROM connections WHERE follower_id = ? AND following_id = ?");
        $stmt->execute([$auth['user_id'], $targetId]);
        respond(['success' => true]);
    }

    $stmt = $conn->prepare(
        "INSERT INTO connections (follower_id, following_id, status)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status)"
    );
    $stmt->execute([$auth['user_id'], $targetId, $status]);

    // Only boost reputation if this is a new follow (not an update)
    if ($conn->rowCount() === 1) {
        $conn->prepare("UPDATE users SET reputation = reputation + 10 WHERE id = ?")
             ->execute([$targetId]);
    }

    respond(['success' => true]);
}
?>
