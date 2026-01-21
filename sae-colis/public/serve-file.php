<?php
/**
 * Script pour servir les fichiers uploadés de manière sécurisée
 */

session_start();

// Vérifier que l'utilisateur est authentifié
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    die('Non authentifié');
}

// Récupérer le chemin du fichier
$file = $_GET['file'] ?? '';

if (empty($file)) {
    http_response_code(400);
    die('Fichier non spécifié');
}

// Sécurité : empêcher l'accès à des fichiers en dehors du dossier uploads
$file = basename($file); // Enlève tout chemin, garde seulement le nom de fichier

// Chemin absolu vers le fichier
$filePath = __DIR__ . '/../uploads/' . $file;

// Vérifier que le fichier existe
if (!file_exists($filePath)) {
    http_response_code(404);
    die('Fichier introuvable');
}

// Déterminer le type MIME
$extension = strtolower(pathinfo($file, PATHINFO_EXTENSION));
$mimeTypes = [
    'pdf' => 'application/pdf',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png'
];

$mimeType = $mimeTypes[$extension] ?? 'application/octet-stream';

// Envoyer les headers
header('Content-Type: ' . $mimeType);
header('Content-Length: ' . filesize($filePath));
header('Content-Disposition: inline; filename="' . basename($file) . '"');
header('Cache-Control: private, max-age=3600');

// Envoyer le fichier
readfile($filePath);
exit;
