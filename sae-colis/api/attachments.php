<?php
/**
 * API Gestion des Pièces Jointes - SAE-Colis
 * Upload et gestion des documents (BC, factures, etc.)
 */

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Gestion preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/test-mode.php';

// Activer le mode test si configuré
initTestSession();
showTestModeWarning();

// Fonction helper pour réponses JSON
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Vérifier authentification
function checkAuth($pdo) {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['success' => false, 'error' => 'Non authentifié'], 401);
    }

    // Vérifier que l'utilisateur existe et est actif
    $stmt = $pdo->prepare("SELECT id, role, actif FROM users WHERE id = :id");
    $stmt->execute(['id' => $_SESSION['user_id']]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !$user['actif']) {
        session_destroy();
        jsonResponse(['success' => false, 'error' => 'Session invalide'], 401);
    }

    return $user;
}

// Vérifier que l'utilisateur a un rôle spécifique
function checkRole($user, $allowedRoles) {
    if (!in_array($user['role'], $allowedRoles)) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé'], 403);
    }
}

// ================================================================
// UPLOAD DE PIÈCE JOINTE
// ================================================================
function handleUpload($pdo, $user) {
    checkRole($user, ['sf', 'directeur', 'agent', 'superadmin']);

    // Vérifier qu'un fichier a été uploadé
    if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(['success' => false, 'error' => 'Aucun fichier uploadé'], 400);
    }

    $file = $_FILES['file'];
    $orderId = intval($_POST['order_id'] ?? 0);
    $type = $_POST['type'] ?? 'bc'; // bc, facture, autre

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe et récupérer son statut
    $stmt = $pdo->prepare("SELECT id, statut FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $commande = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$commande) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    // Vérifier que la commande est livrée si c'est un bon d'achat
    if ($type === 'bon_achat' && $commande['statut'] !== 'livree') {
        jsonResponse(['success' => false, 'error' => 'Le bon d\'achat ne peut être envoyé que pour une commande livrée'], 400);
    }

    // Extensions autorisées
    $allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    $fileExtension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));

    if (!in_array($fileExtension, $allowedExtensions)) {
        jsonResponse(['success' => false, 'error' => 'Type de fichier non autorisé. Formats acceptés: PDF, JPG, PNG'], 400);
    }

    // Taille max: 10MB
    if ($file['size'] > 10 * 1024 * 1024) {
        jsonResponse(['success' => false, 'error' => 'Fichier trop volumineux (max 10MB)'], 400);
    }

    // Créer le dossier uploads s'il n'existe pas
    $uploadDir = __DIR__ . '/../uploads/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    // Générer un nom de fichier unique selon le type
    $filePrefix = ($type === 'bon_achat') ? 'BON_ACHAT_' : 'BC_';
    $fileName = $filePrefix . $orderId . '_' . time() . '.' . $fileExtension;
    $filePath = $uploadDir . $fileName;

    // Déplacer le fichier
    if (!move_uploaded_file($file['tmp_name'], $filePath)) {
        jsonResponse(['success' => false, 'error' => 'Erreur lors de l\'upload du fichier'], 500);
    }

    // Enregistrer dans la base de données
    try {
        // Mapper le type vers la catégorie
        $categorieMap = [
            'bc' => 'bon_commande',
            'bc_signe' => 'bc_signe',
            'facture' => 'facture',
            'devis' => 'devis',
            'bl' => 'bon_livraison',
            'bon_achat' => 'bon_achat'
        ];
        $categorie = $categorieMap[$type] ?? 'autre';

        // Déterminer le type MIME
        $mimeTypes = [
            'pdf' => 'application/pdf',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png'
        ];
        $typeMime = $mimeTypes[$fileExtension] ?? 'application/octet-stream';

        $stmt = $pdo->prepare("
            INSERT INTO pieces_jointes (commande_id, nom_fichier, chemin_fichier, categorie, type_mime, taille_octets, ajoute_par)
            VALUES (:commande_id, :nom_fichier, :chemin_fichier, :categorie, :type_mime, :taille_octets, :ajoute_par)
        ");

        $stmt->execute([
            'commande_id' => $orderId,
            'nom_fichier' => $file['name'],
            'chemin_fichier' => $fileName,
            'categorie' => $categorie,
            'type_mime' => $typeMime,
            'taille_octets' => $file['size'],
            'ajoute_par' => $user['id']
        ]);

        $attachmentId = $pdo->lastInsertId();

        jsonResponse([
            'success' => true,
            'message' => 'Fichier uploadé avec succès',
            'attachment' => [
                'id' => $attachmentId,
                'nom_fichier' => $file['name'],
                'chemin_fichier' => $fileName,
                'categorie' => $categorie,
                'taille_octets' => $file['size']
            ]
        ]);

    } catch (Exception $e) {
        // Supprimer le fichier en cas d'erreur DB
        if (file_exists($filePath)) {
            unlink($filePath);
        }
        jsonResponse(['success' => false, 'error' => 'Erreur lors de l\'enregistrement: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// LISTE DES PIÈCES JOINTES D'UNE COMMANDE
// ================================================================
function handleList($pdo, $user) {
    $orderId = intval($_GET['order_id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    $stmt = $pdo->prepare("
        SELECT
            pj.*,
            u.nom AS ajoute_par_nom,
            u.prenom AS ajoute_par_prenom
        FROM pieces_jointes pj
        LEFT JOIN users u ON pj.ajoute_par = u.id
        WHERE pj.commande_id = :order_id
        ORDER BY pj.date_ajout DESC
    ");

    $stmt->execute(['order_id' => $orderId]);
    $attachments = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse([
        'success' => true,
        'attachments' => $attachments
    ]);
}

// ================================================================
// SUPPRIMER UNE PIÈCE JOINTE
// ================================================================
function handleDelete($pdo, $user) {
    checkRole($user, ['sf', 'directeur', 'superadmin']);

    $attachmentId = intval($_POST['id'] ?? 0);

    if (!$attachmentId) {
        jsonResponse(['success' => false, 'error' => 'ID pièce jointe requis'], 400);
    }

    // Récupérer le chemin du fichier
    $stmt = $pdo->prepare("SELECT chemin_fichier FROM pieces_jointes WHERE id = :id");
    $stmt->execute(['id' => $attachmentId]);
    $attachment = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$attachment) {
        jsonResponse(['success' => false, 'error' => 'Pièce jointe introuvable'], 404);
    }

    // Supprimer le fichier physique
    $filePath = __DIR__ . '/../uploads/' . $attachment['chemin_fichier'];
    if (file_exists($filePath)) {
        unlink($filePath);
    }

    // Supprimer de la base de données
    $stmt = $pdo->prepare("DELETE FROM pieces_jointes WHERE id = :id");
    $stmt->execute(['id' => $attachmentId]);

    jsonResponse([
        'success' => true,
        'message' => 'Pièce jointe supprimée'
    ]);
}

// ================================================================
// ROUTER PRINCIPAL
// ================================================================
try {
    $pdo = getDatabaseConnection();
    $user = checkAuth($pdo);

    $action = $_GET['action'] ?? '';

    switch ($action) {
        case 'upload':
            handleUpload($pdo, $user);
            break;

        case 'list':
            handleList($pdo, $user);
            break;

        case 'delete':
            handleDelete($pdo, $user);
            break;

        default:
            jsonResponse(['success' => false, 'error' => 'Action non reconnue'], 400);
    }

} catch (Exception $e) {
    error_log("Erreur API Attachments: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur'], 500);
}
