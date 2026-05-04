<?php
function handleGetRooms($conn) {
    $stmt = $conn->query("SELECT r.*, u.username as creator, (SELECT COUNT(*) FROM room_members WHERE room_id = r.id) as member_count FROM rooms r LEFT JOIN users u ON r.created_by = u.id ORDER BY r.created_at DESC");
    respond($stmt->fetchAll());
}

function handleCreateRoom($conn, $auth, $body) {
    $name = trim($body['name'] ?? '');
    $desc = $body['description'] ?? '';
    $type = $body['room_type'] ?? 'private_chamber';
    if (!$name) respond(['error' => 'Room name required'], 400);
    $stmt = $conn->prepare("INSERT INTO rooms (name, description, room_type, created_by) VALUES (?, ?, ?, ?)");
    $stmt->execute([$name, $desc, $type, $auth['user_id']]);
    $rid = $conn->lastInsertId();
    $conn->prepare("INSERT INTO room_members (room_id, user_id) VALUES (?, ?)")->execute([$rid, $auth['user_id']]);
    respond(['success' => true, 'room_id' => $rid]);
}
?>
