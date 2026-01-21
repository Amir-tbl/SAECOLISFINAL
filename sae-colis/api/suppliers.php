<?php
/**
 * API Gestion des Fournisseurs - SAE-Colis
 * Endpoints pour gérer les fournisseurs
 */

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/test-mode.php';

// Activer le mode test si configuré
initTestSession();
showTestModeWarning();

function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function checkAuth($pdo) {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['success' => false, 'error' => 'Non authentifié'], 401);
    }

    $stmt = $pdo->prepare("SELECT id, role, actif FROM users WHERE id = :id");
    $stmt->execute(['id' => $_SESSION['user_id']]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !$user['actif']) {
        session_destroy();
        jsonResponse(['success' => false, 'error' => 'Session invalide'], 401);
    }

    return $user;
}

function checkRole($user, $allowedRoles) {
    if (!in_array($user['role'], $allowedRoles)) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé'], 403);
    }
}

// ================================================================
// LISTE DES FOURNISSEURS
// Accessible par: tous les utilisateurs connectés
// ================================================================
function handleListSuppliers($pdo, $user) {
    // Récupérer tous les fournisseurs avec le nombre de commandes
    $sql = "
        SELECT
            f.*,
            COUNT(c.id) as nb_commandes
        FROM fournisseurs f
        LEFT JOIN commandes c ON f.id = c.fournisseur_id
        GROUP BY f.id
        ORDER BY f.nom ASC
    ";

    $stmt = $pdo->query($sql);
    $suppliers = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse([
        'success' => true,
        'suppliers' => $suppliers,
        'count' => count($suppliers)
    ]);
}

// ================================================================
// DÉTAILS D'UN FOURNISSEUR
// ================================================================
function handleGetSupplier($pdo, $user) {
    $id = intval($_GET['id'] ?? 0);

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID fournisseur requis'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM fournisseurs WHERE id = :id");
    $stmt->execute(['id' => $id]);
    $supplier = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$supplier) {
        jsonResponse(['success' => false, 'error' => 'Fournisseur introuvable'], 404);
    }

    jsonResponse([
        'success' => true,
        'supplier' => $supplier
    ]);
}

// ================================================================
// CRÉER UN FOURNISSEUR
// Accessible par: Agent, SF, Directeur, SuperAdmin
// ================================================================
function handleCreateSupplier($pdo, $user) {
    checkRole($user, ['agent', 'sf', 'directeur', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);

    // Log pour debug
    error_log("🆕 Création fournisseur demandée par user_id: " . $user['id'] . " (role: " . $user['role'] . ")");
    error_log("📦 Données reçues: " . json_encode($input));

    // Validation
    if (!isset($input['nom']) || trim($input['nom']) === '') {
        error_log("❌ Validation échouée: nom manquant");
        jsonResponse(['success' => false, 'error' => 'Le nom du fournisseur est requis'], 400);
    }

    if (!isset($input['email']) || trim($input['email']) === '') {
        error_log("❌ Validation échouée: email manquant");
        jsonResponse(['success' => false, 'error' => 'L\'email est requis'], 400);
    }

    // Vérifier unicité du nom
    $stmt = $pdo->prepare("SELECT id FROM fournisseurs WHERE nom = :nom");
    $stmt->execute(['nom' => trim($input['nom'])]);
    if ($stmt->fetch()) {
        error_log("❌ Fournisseur déjà existant: " . $input['nom']);
        jsonResponse(['success' => false, 'error' => 'Un fournisseur avec ce nom existe déjà'], 400);
    }

    try {
        $stmt = $pdo->prepare("
            INSERT INTO fournisseurs (
                nom, email, telephone, adresse, code_postal, ville, pays, actif
            ) VALUES (
                :nom, :email, :telephone, :adresse, :code_postal, :ville, :pays, 1
            )
        ");

        $stmt->execute([
            'nom' => trim($input['nom']),
            'email' => trim($input['email']),
            'telephone' => trim($input['telephone'] ?? ''),
            'adresse' => trim($input['adresse'] ?? ''),
            'code_postal' => trim($input['code_postal'] ?? ''),
            'ville' => trim($input['ville'] ?? ''),
            'pays' => trim($input['pays'] ?? 'France')
        ]);

        $supplierId = $pdo->lastInsertId();
        error_log("✅ Fournisseur créé avec succès: " . $input['nom'] . " (ID: $supplierId)");

        jsonResponse([
            'success' => true,
            'message' => 'Fournisseur créé avec succès',
            'supplier_id' => $supplierId
        ], 201);

    } catch (PDOException $e) {
        error_log("❌ Erreur SQL création fournisseur: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur création fournisseur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// MODIFIER UN FOURNISSEUR
// Accessible par: SF, SuperAdmin
// ================================================================
function handleUpdateSupplier($pdo, $user) {
    checkRole($user, ['sf', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($input['id'] ?? 0);

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID fournisseur requis'], 400);
    }

    // Vérifier existence
    $stmt = $pdo->prepare("SELECT id FROM fournisseurs WHERE id = :id");
    $stmt->execute(['id' => $id]);
    if (!$stmt->fetch()) {
        jsonResponse(['success' => false, 'error' => 'Fournisseur introuvable'], 404);
    }

    try {
        $updates = [];
        $params = ['id' => $id];

        if (isset($input['nom'])) {
            $updates[] = "nom = :nom";
            $params['nom'] = trim($input['nom']);
        }

        if (isset($input['email'])) {
            $updates[] = "email = :email";
            $params['email'] = trim($input['email']);
        }

        if (isset($input['telephone'])) {
            $updates[] = "telephone = :telephone";
            $params['telephone'] = trim($input['telephone']);
        }

        if (isset($input['adresse'])) {
            $updates[] = "adresse = :adresse";
            $params['adresse'] = trim($input['adresse']);
        }

        if (isset($input['code_postal'])) {
            $updates[] = "code_postal = :code_postal";
            $params['code_postal'] = trim($input['code_postal']);
        }

        if (isset($input['ville'])) {
            $updates[] = "ville = :ville";
            $params['ville'] = trim($input['ville']);
        }

        if (isset($input['pays'])) {
            $updates[] = "pays = :pays";
            $params['pays'] = trim($input['pays']);
        }

        if (isset($input['actif'])) {
            $updates[] = "actif = :actif";
            $params['actif'] = $input['actif'] ? 1 : 0;
        }

        if (empty($updates)) {
            jsonResponse(['success' => false, 'error' => 'Aucune modification fournie'], 400);
        }

        $sql = "UPDATE fournisseurs SET " . implode(', ', $updates) . " WHERE id = :id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        jsonResponse([
            'success' => true,
            'message' => 'Fournisseur modifié avec succès'
        ]);

    } catch (PDOException $e) {
        jsonResponse(['success' => false, 'error' => 'Erreur modification fournisseur'], 500);
    }
}

// ================================================================
// ACTIVER/DÉSACTIVER UN FOURNISSEUR
// Accessible par: SF, SuperAdmin
// ================================================================
function handleToggleSupplier($pdo, $user) {
    checkRole($user, ['sf', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($input['id'] ?? 0);

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID fournisseur requis'], 400);
    }

    $stmt = $pdo->prepare("SELECT actif FROM fournisseurs WHERE id = :id");
    $stmt->execute(['id' => $id]);
    $supplier = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$supplier) {
        jsonResponse(['success' => false, 'error' => 'Fournisseur introuvable'], 404);
    }

    $newStatus = $supplier['actif'] ? 0 : 1;

    $stmt = $pdo->prepare("UPDATE fournisseurs SET actif = :actif WHERE id = :id");
    $stmt->execute(['actif' => $newStatus, 'id' => $id]);

    jsonResponse([
        'success' => true,
        'message' => $newStatus ? 'Fournisseur activé' : 'Fournisseur désactivé',
        'actif' => $newStatus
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
        case 'list':
            handleListSuppliers($pdo, $user);
            break;

        case 'get':
            handleGetSupplier($pdo, $user);
            break;

        case 'create':
            handleCreateSupplier($pdo, $user);
            break;

        case 'update':
            handleUpdateSupplier($pdo, $user);
            break;

        case 'toggle':
            handleToggleSupplier($pdo, $user);
            break;

        default:
            jsonResponse(['success' => false, 'error' => 'Action invalide'], 400);
    }

} catch (PDOException $e) {
    error_log("Erreur BDD suppliers.php: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur'], 500);
} catch (Exception $e) {
    error_log("Erreur suppliers.php: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur'], 500);
}
