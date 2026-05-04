<?php
/**
 * Auth API — Nexum
 * Hardened: input validation, username regex, password length, sanitization
 */

function handleRegister($conn, $body) {
    $username      = trim($body['username'] ?? '');
    $email         = trim($body['email'] ?? '');
    $password      = $body['password'] ?? '';
    $role          = $body['role'] ?? 'free';
    $anonymous     = !empty($body['anonymous_mode']);
    $publicKey     = $body['public_key'] ?? '';
    $location      = trim($body['location_label'] ?? '');
    
    $lat = isset($body['lat']) ? filter_var($body['lat'], FILTER_VALIDATE_FLOAT) : null;
    $lng = isset($body['lng']) ? filter_var($body['lng'], FILTER_VALIDATE_FLOAT) : null;
    if ($lat === false || $lat < -90 || $lat > 90) $lat = null;
    if ($lng === false || $lng < -180 || $lng > 180) $lng = null;

    $acceptedRules = !empty($body['accepted_rules']);

    // ── Input validation ─────────────────────────────────────────────────────

    // Username: 3-30 chars, alphanumeric + underscore only
    if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $username)) {
        respond([
            'error'    => 'Username must be 3-30 characters: letters, numbers, underscores only.',
            'error_ar' => 'اسم المستخدم يجب أن يكون 3-30 حرف: أحرف، أرقام، أو شرطة سفلية فقط.',
        ], 422);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond([
            'error'    => 'Invalid email address',
            'error_ar' => 'البريد الإلكتروني غير صالح',
        ], 422);
    }

    // Password: 8-128 chars
    $pwLen = strlen($password);
    if ($pwLen < 8 || $pwLen > 128) {
        respond([
            'error'    => 'Password must be 8 to 128 characters.',
            'error_ar' => 'كلمة المرور يجب أن تكون بين 8 و 128 حرفاً.',
        ], 422);
    }

    if (!$acceptedRules) {
        respond(['error' => 'You must accept the rules', 'error_ar' => 'يجب قبول القواعد'], 400);
    }

    // Role whitelist
    $validRoles = ['queen', 'king', 'servant', 'maid', 'free'];
    if (!in_array($role, $validRoles, true)) $role = 'free';

    // Public key: limit size (JWK for P-256 is ~300 chars)
    if (strlen($publicKey) > 1024) {
        respond(['error' => 'Invalid public key'], 400);
    }

    // ── Uniqueness check ─────────────────────────────────────────────────────
    $stmt = $conn->prepare("SELECT id FROM users WHERE username = ? OR email = ?");
    $stmt->execute([$username, $email]);
    if ($stmt->fetch()) {
        respond(['error' => 'Username or email already taken', 'error_ar' => 'اسم المستخدم أو البريد الإلكتروني محجوز'], 409);
    }

    // ── Handle Avatar Upload ─────────────────────────────────────────────────
    $avatarUrl = null;
    if (isset($_FILES['avatar']) && $_FILES['avatar']['error'] === UPLOAD_ERR_OK) {
        $tmpName = $_FILES['avatar']['tmp_name'];
        $name    = basename($_FILES['avatar']['name']);
        $ext     = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        
        if (in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'])) {
            $uploadDir = __DIR__ . '/../uploads/avatars/';
            if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);
            $newName = uniqid('avatar_') . '.' . $ext;
            if (move_uploaded_file($tmpName, $uploadDir . $newName)) {
                $avatarUrl = '/uploads/avatars/' . $newName;
            }
        }
    }

    // ── Create user ──────────────────────────────────────────────────────────
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $conn->prepare(
        "INSERT INTO users (username, email, password_hash, role, anonymous_mode, public_key, location_label, avatar_url, lat, lng, accepted_rules)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)"
    );
    $stmt->execute([$username, $email, $hash, $role, $anonymous ? 1 : 0, $publicKey, $location, $avatarUrl, $lat, $lng]);
    $userId = (int)$conn->lastInsertId();

    $token = JWTHandler::encode(['user_id' => $userId, 'username' => $username, 'role' => $role]);
    respond(['success' => true, 'token' => $token, 'user' => [
        'id' => $userId, 'username' => $username, 'role' => $role, 'reputation' => 0,
    ]]);
}

function handleLogin($conn, $body) {
    $username = trim($body['username'] ?? '');
    $password = $body['password'] ?? '';

    // Minimal validation to prevent excessive DB queries
    if (!$username || !$password) {
        respond(['error' => 'Credentials required', 'error_ar' => 'بيانات الدخول مطلوبة'], 400);
    }
    if (strlen($username) > 255 || strlen($password) > 128) {
        // Still use generic error to avoid username enumeration timing
        respond(['error' => 'Invalid credentials', 'error_ar' => 'بيانات غير صحيحة'], 401);
    }

    $stmt = $conn->prepare(
        "SELECT id, username, password_hash, role, reputation, avatar_url, anonymous_mode
         FROM users WHERE (username = ? OR email = ?) AND is_active = 1"
    );
    $stmt->execute([$username, $username]);
    $user = $stmt->fetch();

    // Always run password_verify to prevent timing attacks even if user not found
    $dummyHash = '$2y$12$invalidhashpadding000000000000000000000000000000000000000';
    $hash      = $user['password_hash'] ?? $dummyHash;
    $valid     = password_verify($password, $hash);

    if (!$user || !$valid) {
        respond(['error' => 'Invalid credentials', 'error_ar' => 'بيانات غير صحيحة'], 401);
    }

    $token = JWTHandler::encode([
        'user_id'  => $user['id'],
        'username' => $user['username'],
        'role'     => $user['role'],
    ]);
    unset($user['password_hash']);
    respond(['success' => true, 'token' => $token, 'user' => $user]);
}
?>
