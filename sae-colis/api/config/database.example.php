<?php
/**
 * Configuration de la base de données - SAE-Colis (EXEMPLE)
 *
 * INSTRUCTIONS :
 * 1. Copiez ce fichier et renommez-le en "database.php"
 * 2. Modifiez les valeurs ci-dessous selon votre configuration
 */

// Configuration de la base de données
define('DB_HOST', 'localhost');
define('DB_NAME', 'sae_colis');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

/**
 * Obtenir une connexion PDO à la base de données
 * @return PDO
 * @throws PDOException
 */
function getDatabaseConnection() {
    static $pdo = null;

    if ($pdo === null) {
        $dsn = sprintf(
            "mysql:host=%s;dbname=%s;charset=%s",
            DB_HOST,
            DB_NAME,
            DB_CHARSET
        );

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES " . DB_CHARSET
        ];

        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            error_log("Erreur connexion BDD: " . $e->getMessage());
            throw new PDOException("Impossible de se connecter à la base de données");
        }
    }

    return $pdo;
}
