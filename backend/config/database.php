<?php
/**
 * Database Connection — Nexum
 * Credentials loaded from environment variables.
 * Set: NEXUM_DB_HOST, NEXUM_DB_NAME, NEXUM_DB_USER, NEXUM_DB_PASS
 */
class Database {
    private string $host;
    private string $db_name;
    private string $username;
    private string $password;

    public function __construct() {
        $this->host     = getenv('NEXUM_DB_HOST') ?: 'localhost';
        $this->db_name  = getenv('NEXUM_DB_NAME') ?: 'nexum_db';
        $this->username = getenv('NEXUM_DB_USER') ?: 'root';
        $this->password = getenv('NEXUM_DB_PASS') ?: '';
    }

    public function getConnection(): ?PDO {
        try {
            $pdo = new PDO(
                "mysql:host={$this->host};dbname={$this->db_name};charset=utf8mb4",
                $this->username,
                $this->password,
                [
                    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES   => false, // real prepared statements
                    PDO::MYSQL_ATTR_FOUND_ROWS   => true,
                ]
            );
            return $pdo;
        } catch (PDOException $e) {
            // Never expose DB error details to client
            error_log("[Nexum] DB Connection failed: " . $e->getMessage());
            return null;
        }
    }
}
?>
