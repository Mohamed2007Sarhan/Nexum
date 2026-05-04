<?php
function handleGetEvents($conn) {
    $stmt = $conn->query("SELECT e.*, u.username as creator FROM events e LEFT JOIN users u ON e.created_by = u.id ORDER BY e.scheduled_at DESC LIMIT 20");
    respond($stmt->fetchAll());
}
?>
