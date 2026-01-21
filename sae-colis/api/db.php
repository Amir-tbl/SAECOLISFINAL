<?php
/**
 * Connexion à la base de données MariaDB
 * Fichier de configuration centralisé pour PDO
 */

// Configuration de la base de données
define('DB_HOST', 'localhost');
define('DB_NAME', 'sae_colis');
define('DB_USER', 'root');
define('DB_PASS', ''); // Vide pour Laragon par défaut
define('DB_CHARSET', 'utf8mb4');

// Options PDO pour une meilleure sécurité et gestion d'erreurs
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    // Création de la connexion PDO
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET,
        DB_USER,
        DB_PASS,
        $options
    );

    // Définir le fuseau horaire pour MySQL
    $pdo->exec("SET time_zone = '+01:00'"); // Fuseau horaire France (UTC+1)

} catch (PDOException $e) {
    // En production, logger l'erreur au lieu de l'afficher
    error_log("Erreur de connexion DB: " . $e->getMessage());

    // Retourner une erreur JSON si c'est une requête AJAX
    if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) == 'xmlhttprequest') {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode([
            'success' => false,
            'error' => 'Erreur de connexion à la base de données'
        ]);
        exit;
    }

    // Sinon afficher une page d'erreur simple
    die("Erreur de connexion à la base de données. Veuillez contacter l'administrateur.");
}

/**
 * Fonction utilitaire pour retourner des réponses JSON
 */
function jsonResponse($data, $httpCode = 200) {
    http_response_code($httpCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Fonction pour sécuriser les entrées (protection XSS)
 */
function sanitize($data) {
    return htmlspecialchars(strip_tags(trim($data)), ENT_QUOTES, 'UTF-8');
}
