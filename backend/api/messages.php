<?php
/**
 * Messages API — Nexum
 * Hardened: size limits, receiver existence check, sanitized output
 * Server stores ONLY ciphertext — never decrypts.
 */

// Max 64KB for encrypted content (reasonable for E2E text messages)
const MAX_ENC_CONTENT_BYTES = 65536;
const MAX_IV_BYTES          = 512;
const MAX_EPH_KEY_BYTES     = 1024;

function handleSendMessage(PDO $conn, array $auth, array $body): void {
    $receiverId = isset($body['receiver_id']) ? (int)$body['receiver_id'] : null;
    $roomId     = isset($body['room_id'])     ? (int)$body['room_id']     : null;
    $encContent = $body['encrypted_content'] ?? '';
    $iv         = $body['iv'] ?? '';
    $ephKey     = $body['ephemeral_public_key'] ?? null;

    // Validate required fields
    if (!$encContent || !$iv) {
        respond(['error' => 'Encrypted content and IV required'], 400);
    }
    if (!$receiverId && !$roomId) {
        respond(['error' => 'Receiver or room required'], 400);
    }

    // Size limits (DoS prevention)
    if (strlen($encContent) > MAX_ENC_CONTENT_BYTES) {
        respond(['error' => 'Message too large'], 413);
    }
    if (strlen($iv) > MAX_IV_BYTES) {
        respond(['error' => 'Invalid IV'], 400);
    }
    if ($ephKey !== null && strlen($ephKey) > MAX_EPH_KEY_BYTES) {
        respond(['error' => 'Invalid ephemeral key'], 400);
    }

    // Verify receiver exists (prevents messages to phantom users)
    if ($receiverId) {
        $check = $conn->prepare("SELECT id FROM users WHERE id = ? AND is_active = 1");
        $check->execute([$receiverId]);
        if (!$check->fetch()) {
            respond(['error' => 'Recipient not found'], 404);
        }
        // Prevent self-messaging
        if ($receiverId === (int)$auth['user_id']) {
            respond(['error' => 'Cannot message yourself'], 400);
        }
    }

    // Verify room exists (if room-based message)
    if ($roomId) {
        $check = $conn->prepare("SELECT id FROM rooms WHERE id = ?");
        $check->execute([$roomId]);
        if (!$check->fetch()) {
            respond(['error' => 'Room not found'], 404);
        }
    }

    $stmt = $conn->prepare(
        "INSERT INTO messages (sender_id, receiver_id, room_id, encrypted_content, iv, ephemeral_public_key)
         VALUES (?, ?, ?, ?, ?, ?)"
    );
    $stmt->execute([$auth['user_id'], $receiverId, $roomId, $encContent, $iv, $ephKey]);
    respond(['success' => true, 'message_id' => (int)$conn->lastInsertId()]);
}

function handleGetMessagesUser(PDO $conn, array $auth, int $otherUserId): void {
    // Cannot fetch conversation with self
    if ($otherUserId === (int)$auth['user_id']) {
        respond(['error' => 'Invalid conversation'], 400);
    }

    // Verify the other user exists
    $check = $conn->prepare("SELECT id FROM users WHERE id = ? AND is_active = 1");
    $check->execute([$otherUserId]);
    if (!$check->fetch()) {
        respond(['error' => 'User not found'], 404);
    }

    $stmt = $conn->prepare("
        SELECT m.id, m.encrypted_content, m.iv, m.ephemeral_public_key,
               m.sender_id, m.is_read, m.created_at,
               u.username, u.role, u.avatar_url
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE (m.sender_id = ? AND m.receiver_id = ?)
           OR (m.sender_id = ? AND m.receiver_id = ?)
        ORDER BY m.created_at ASC
        LIMIT 100
    ");
    $stmt->execute([$auth['user_id'], $otherUserId, $otherUserId, $auth['user_id']]);
    respond($stmt->fetchAll());
}

function handleGetMessagesRoom(PDO $conn, array $auth, int $roomId): void {
    // Verify room exists
    $check = $conn->prepare("SELECT id FROM rooms WHERE id = ?");
    $check->execute([$roomId]);
    if (!$check->fetch()) {
        respond(['error' => 'Room not found'], 404);
    }

    $stmt = $conn->prepare("
        SELECT m.id, m.encrypted_content, m.iv, m.ephemeral_public_key,
               m.sender_id, m.is_read, m.created_at,
               u.username, u.role, u.avatar_url
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE m.room_id = ?
        ORDER BY m.created_at ASC
        LIMIT 100
    ");
    $stmt->execute([$roomId]);
    respond($stmt->fetchAll());
}

function handleGetConversations(PDO $conn, array $auth): void {
    $stmt = $conn->prepare("
        SELECT u.id, u.username, u.role, u.avatar_url,
               MAX(m.created_at) as last_message_at
        FROM messages m
        JOIN users u ON (u.id = m.sender_id OR u.id = m.receiver_id)
        WHERE (m.sender_id = ? OR m.receiver_id = ?)
          AND u.id != ?
          AND u.is_active = 1
        GROUP BY u.id, u.username, u.role, u.avatar_url
        ORDER BY last_message_at DESC
        LIMIT 50
    ");
    $stmt->execute([$auth['user_id'], $auth['user_id'], $auth['user_id']]);
    respond($stmt->fetchAll());
}
?>
