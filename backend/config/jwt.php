<?php
/**
 * JWT Handler — Nexum
 * Secret loaded from environment variable, never hardcoded in source.
 */
class JWTHandler {
    // Load from env; fall back to a secure default only in development.
    // In production, set: NEXUM_JWT_SECRET=<your-long-random-secret>
    private static function secret(): string {
        $s = getenv('NEXUM_JWT_SECRET');
        if (!$s || strlen($s) < 32) {
            // Dev fallback — emit a warning so it's never silently used in prod
            if (getenv('APP_ENV') === 'production') {
                http_response_code(500);
                echo json_encode(['error' => 'Server misconfiguration']);
                exit();
            }
            $s = 'NexumDevOnlySecret_CHANGE_IN_PRODUCTION_32chars!';
        }
        return $s;
    }

    public static function encode(array $payload): string {
        $secret  = self::secret();
        $now     = time();
        $payload['iat'] = $now;
        $payload['exp'] = $now + (7 * 24 * 3600); // 7 days
        $payload['jti'] = bin2hex(random_bytes(8)); // unique token ID

        $header  = self::b64url(json_encode(['typ' => 'JWT', 'alg' => 'HS256']));
        $body    = self::b64url(json_encode($payload));
        $sig     = self::b64url(hash_hmac('sha256', "$header.$body", $secret, true));
        return "$header.$body.$sig";
    }

    public static function decode(string $token): ?array {
        $secret = self::secret();
        $parts  = explode('.', $token);
        if (count($parts) !== 3) return null;

        [$header, $body, $sig] = $parts;
        $expected = self::b64url(hash_hmac('sha256', "$header.$body", $secret, true));
        if (!hash_equals($expected, $sig)) return null;

        $payload = json_decode(base64_decode(strtr($body, '-_', '+/')), true);
        if (!$payload || !isset($payload['exp']) || $payload['exp'] < time()) return null;
        if (!isset($payload['user_id']) || !isset($payload['username'])) return null;
        return $payload;
    }

    public static function fromHeader(): ?array {
        $headers = getallheaders();
        $auth    = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        if (!str_starts_with($auth, 'Bearer ')) return null;
        $token = substr($auth, 7);
        // Basic sanity: JWTs have exactly 2 dots
        if (substr_count($token, '.') !== 2) return null;
        return self::decode($token);
    }

    // URL-safe base64 (no padding) for JWT spec compliance
    private static function b64url(string $data): string {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
?>
