<?php
/**
 * API d'authentification
 * Gère le login, logout, vérification de session
 */

session_start();

// Inclure la connexion à la base de données
require_once __DIR__ . '/config/database.php';
$pdo = getDatabaseConnection();

// Définir les headers CORS et JSON
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Gérer les requêtes OPTIONS (preflight)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Fonction helper pour les réponses JSON
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Récupérer l'action demandée
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'login':
        handleLogin();
        break;

    case 'logout':
        handleLogout();
        break;

    case 'check':
        handleCheckSession();
        break;

    case 'verify-role':
        handleVerifyRole();
        break;

    default:
        jsonResponse(['success' => false, 'error' => 'Action non reconnue'], 400);
}

/**
 * Gère la connexion d'un utilisateur
 */
function handleLogin() {
    global $pdo;

    // Récupérer les données POST (JSON)
    $input = json_decode(file_get_contents('php://input'), true);

    $email = $input['email'] ?? '';
    $password = $input['password'] ?? '';

    // Validation des champs
    if (empty($email) || empty($password)) {
        jsonResponse(['success' => false, 'error' => 'Email et mot de passe requis'], 400);
    }

    try {
        // Rechercher l'utilisateur par email
        $stmt = $pdo->prepare("
            SELECT id, email, password_hash, nom, prenom, role, departement, actif, derniere_connexion
            FROM users
            WHERE email = :email AND actif = 1
        ");
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch();

        // Vérifier si l'utilisateur existe
        if (!$user) {
            jsonResponse(['success' => false, 'error' => 'Email ou mot de passe incorrect'], 401);
        }

        // Vérifier le mot de passe avec bcrypt
        if (!password_verify($password, $user['password_hash'])) {
            jsonResponse(['success' => false, 'error' => 'Email ou mot de passe incorrect'], 401);
        }

        // Mettre à jour la date de dernière connexion
        $updateStmt = $pdo->prepare("
            UPDATE users
            SET derniere_connexion = NOW()
            WHERE id = :id
        ");
        $updateStmt->execute(['id' => $user['id']]);

        // Enregistrer l'utilisateur en session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['email'] = $user['email'];
        $_SESSION['nom'] = $user['nom'];
        $_SESSION['prenom'] = $user['prenom'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['departement'] = $user['departement'];
        $_SESSION['logged_in'] = true;

        // Retourner les informations utilisateur (sans le mot de passe)
        unset($user['password_hash']);

        jsonResponse([
            'success' => true,
            'message' => 'Connexion réussie',
            'user' => $user,
            'redirect' => getDashboardUrl($user['role'])
        ]);

    } catch (PDOException $e) {
        error_log("Erreur login: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la connexion'], 500);
    }
}

/**
 * Gère la déconnexion d'un utilisateur
 */
function handleLogout() {
    // Détruire toutes les variables de session
    $_SESSION = array();

    // Détruire le cookie de session
    if (isset($_COOKIE[session_name()])) {
        setcookie(session_name(), '', time() - 42000, '/');
    }

    // Détruire la session
    session_destroy();

    jsonResponse([
        'success' => true,
        'message' => 'Déconnexion réussie'
    ]);
}

/**
 * Vérifie si l'utilisateur est connecté
 */
function handleCheckSession() {
    if (isset($_SESSION['logged_in']) && $_SESSION['logged_in'] === true) {
        jsonResponse([
            'success' => true,
            'logged_in' => true,
            'user' => [
                'id' => $_SESSION['user_id'],
                'email' => $_SESSION['email'],
                'nom' => $_SESSION['nom'],
                'prenom' => $_SESSION['prenom'],
                'role' => $_SESSION['role'],
                'departement' => $_SESSION['departement']
            ]
        ]);
    } else {
        jsonResponse([
            'success' => true,
            'logged_in' => false
        ]);
    }
}

/**
 * Vérifie si l'utilisateur a le bon rôle
 */
function handleVerifyRole() {
    $input = json_decode(file_get_contents('php://input'), true);
    $requiredRole = $input['role'] ?? '';

    if (!isset($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
        jsonResponse(['success' => false, 'error' => 'Non authentifié', 'logged_in' => false], 401);
    }

    $userRole = $_SESSION['role'];

    // SuperAdmin a accès à tout
    if ($userRole === 'superadmin') {
        jsonResponse(['success' => true, 'authorized' => true]);
    }

    // Vérifier le rôle requis
    if ($userRole === $requiredRole) {
        jsonResponse(['success' => true, 'authorized' => true]);
    }

    jsonResponse(['success' => false, 'error' => 'Accès non autorisé', 'authorized' => false], 403);
}

/**
 * Retourne l'URL du dashboard selon le rôle
 */
function getDashboardUrl($role) {
    switch ($role) {
        case 'agent':
            return '/sae-colis/public/agent/index.html';
        case 'sf':
            return '/sae-colis/public/sf/index.html';
        case 'directeur':
            return '/sae-colis/public/directeur/index.html';
        case 'crit':
            return '/sae-colis/public/crit/index.html';
        case 'superadmin':
            return '/sae-colis/public/superadmin/index.html';
        default:
            return '/sae-colis/public/agent/index.html';
    }
}
