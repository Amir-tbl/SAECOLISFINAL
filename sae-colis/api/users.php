<?php
/**
 * API de gestion des utilisateurs (SuperAdmin uniquement)
 * CRUD complet : Create, Read, Update, Delete
 */

session_start();

// Inclure la connexion à la base de données
require_once __DIR__ . '/db.php';

// Headers
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Gérer les requêtes OPTIONS (preflight)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Vérifier que l'utilisateur est connecté et est SuperAdmin
if (!isset($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
    jsonResponse(['success' => false, 'error' => 'Non authentifié'], 401);
}

if ($_SESSION['role'] !== 'superadmin') {
    jsonResponse(['success' => false, 'error' => 'Accès non autorisé. Réservé aux SuperAdmin.'], 403);
}

// Récupérer l'action et la méthode
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// Router selon l'action
switch ($action) {
    case 'list':
        handleListUsers();
        break;

    case 'get':
        handleGetUser();
        break;

    case 'create':
        handleCreateUser();
        break;

    case 'update':
        handleUpdateUser();
        break;

    case 'delete':
        handleDeleteUser();
        break;

    case 'toggle-active':
        handleToggleActive();
        break;

    case 'reset-password':
        handleResetPassword();
        break;

    case 'stats':
        handleGetStats();
        break;

    default:
        jsonResponse(['success' => false, 'error' => 'Action non reconnue'], 400);
}

/**
 * Liste tous les utilisateurs
 * GET /api/users.php?action=list
 */
function handleListUsers() {
    global $pdo;

    // Paramètres de filtrage et tri
    $role = $_GET['role'] ?? null;
    $actif = $_GET['actif'] ?? null;
    $search = $_GET['search'] ?? null;
    $orderBy = $_GET['orderBy'] ?? 'nom';
    $orderDir = $_GET['orderDir'] ?? 'ASC';

    // Construire la requête
    $sql = "SELECT id, email, nom, prenom, role, departement, actif, date_creation, derniere_connexion
            FROM users
            WHERE 1=1";
    $params = [];

    // Filtrer par rôle
    if ($role) {
        $sql .= " AND role = :role";
        $params['role'] = $role;
    }

    // Filtrer par statut actif
    if ($actif !== null) {
        $sql .= " AND actif = :actif";
        $params['actif'] = (int)$actif;
    }

    // Recherche textuelle
    if ($search) {
        $sql .= " AND (nom LIKE :search OR prenom LIKE :search OR email LIKE :search OR departement LIKE :search)";
        $params['search'] = '%' . $search . '%';
    }

    // Tri
    $allowedOrderBy = ['nom', 'prenom', 'email', 'role', 'departement', 'date_creation', 'actif'];
    if (!in_array($orderBy, $allowedOrderBy)) {
        $orderBy = 'nom';
    }
    $orderDir = strtoupper($orderDir) === 'DESC' ? 'DESC' : 'ASC';
    $sql .= " ORDER BY $orderBy $orderDir";

    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $users = $stmt->fetchAll();

        jsonResponse([
            'success' => true,
            'users' => $users,
            'count' => count($users)
        ]);
    } catch (PDOException $e) {
        error_log("Erreur liste utilisateurs: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la récupération des utilisateurs'], 500);
    }
}

/**
 * Récupère un utilisateur par son ID
 * GET /api/users.php?action=get&id=1
 */
function handleGetUser() {
    global $pdo;

    $id = $_GET['id'] ?? null;

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID utilisateur requis'], 400);
    }

    try {
        $stmt = $pdo->prepare("
            SELECT id, email, nom, prenom, role, departement, actif, date_creation, derniere_connexion
            FROM users
            WHERE id = :id
        ");
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        if (!$user) {
            jsonResponse(['success' => false, 'error' => 'Utilisateur introuvable'], 404);
        }

        jsonResponse([
            'success' => true,
            'user' => $user
        ]);
    } catch (PDOException $e) {
        error_log("Erreur récupération utilisateur: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la récupération de l\'utilisateur'], 500);
    }
}

/**
 * Crée un nouvel utilisateur
 * POST /api/users.php?action=create
 */
function handleCreateUser() {
    global $pdo;

    $input = json_decode(file_get_contents('php://input'), true);

    // Validation des champs requis
    $required = ['email', 'nom', 'prenom', 'role', 'password'];
    foreach ($required as $field) {
        if (empty($input[$field])) {
            jsonResponse(['success' => false, 'error' => "Le champ '$field' est requis"], 400);
        }
    }

    $email = trim($input['email']);
    $nom = trim($input['nom']);
    $prenom = trim($input['prenom']);
    $role = trim($input['role']);
    $departement = trim($input['departement'] ?? '');
    $password = $input['password'];
    $actif = isset($input['actif']) ? (int)$input['actif'] : 1;

    // Validation de l'email
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['success' => false, 'error' => 'Email invalide'], 400);
    }

    // Validation du rôle
    $allowedRoles = ['agent', 'sf', 'directeur', 'crit', 'superadmin'];
    if (!in_array($role, $allowedRoles)) {
        jsonResponse(['success' => false, 'error' => 'Rôle invalide'], 400);
    }

    // Validation du mot de passe (min 8 caractères)
    if (strlen($password) < 8) {
        jsonResponse(['success' => false, 'error' => 'Le mot de passe doit contenir au moins 8 caractères'], 400);
    }

    try {
        // Vérifier que l'email n'existe pas déjà
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = :email");
        $stmt->execute(['email' => $email]);
        if ($stmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Cet email est déjà utilisé'], 409);
        }

        // Hasher le mot de passe
        $passwordHash = password_hash($password, PASSWORD_BCRYPT);

        // Insérer l'utilisateur
        $stmt = $pdo->prepare("
            INSERT INTO users (email, password_hash, nom, prenom, role, departement, actif)
            VALUES (:email, :password_hash, :nom, :prenom, :role, :departement, :actif)
        ");

        $stmt->execute([
            'email' => $email,
            'password_hash' => $passwordHash,
            'nom' => $nom,
            'prenom' => $prenom,
            'role' => $role,
            'departement' => $departement,
            'actif' => $actif
        ]);

        $userId = $pdo->lastInsertId();

        jsonResponse([
            'success' => true,
            'message' => 'Utilisateur créé avec succès',
            'user_id' => $userId
        ], 201);

    } catch (PDOException $e) {
        error_log("Erreur création utilisateur: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la création de l\'utilisateur'], 500);
    }
}

/**
 * Met à jour un utilisateur existant
 * PUT /api/users.php?action=update
 */
function handleUpdateUser() {
    global $pdo;

    $input = json_decode(file_get_contents('php://input'), true);

    $id = $input['id'] ?? null;

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID utilisateur requis'], 400);
    }

    // Récupérer l'utilisateur actuel
    $stmt = $pdo->prepare("SELECT * FROM users WHERE id = :id");
    $stmt->execute(['id' => $id]);
    $currentUser = $stmt->fetch();

    if (!$currentUser) {
        jsonResponse(['success' => false, 'error' => 'Utilisateur introuvable'], 404);
    }

    // Préparer les champs à mettre à jour
    $updates = [];
    $params = ['id' => $id];

    if (isset($input['email'])) {
        $email = trim($input['email']);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['success' => false, 'error' => 'Email invalide'], 400);
        }

        // Vérifier que l'email n'est pas déjà utilisé par un autre utilisateur
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = :email AND id != :id");
        $stmt->execute(['email' => $email, 'id' => $id]);
        if ($stmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Cet email est déjà utilisé'], 409);
        }

        $updates[] = "email = :email";
        $params['email'] = $email;
    }

    if (isset($input['nom'])) {
        $updates[] = "nom = :nom";
        $params['nom'] = trim($input['nom']);
    }

    if (isset($input['prenom'])) {
        $updates[] = "prenom = :prenom";
        $params['prenom'] = trim($input['prenom']);
    }

    if (isset($input['role'])) {
        $role = trim($input['role']);
        $allowedRoles = ['agent', 'sf', 'directeur', 'crit', 'superadmin'];
        if (!in_array($role, $allowedRoles)) {
            jsonResponse(['success' => false, 'error' => 'Rôle invalide'], 400);
        }
        $updates[] = "role = :role";
        $params['role'] = $role;
    }

    if (isset($input['departement'])) {
        $updates[] = "departement = :departement";
        $params['departement'] = trim($input['departement']);
    }

    if (isset($input['actif'])) {
        $updates[] = "actif = :actif";
        $params['actif'] = (int)$input['actif'];
    }

    // Si un nouveau mot de passe est fourni
    if (!empty($input['password'])) {
        if (strlen($input['password']) < 8) {
            jsonResponse(['success' => false, 'error' => 'Le mot de passe doit contenir au moins 8 caractères'], 400);
        }
        $updates[] = "password_hash = :password_hash";
        $params['password_hash'] = password_hash($input['password'], PASSWORD_BCRYPT);
    }

    if (empty($updates)) {
        jsonResponse(['success' => false, 'error' => 'Aucun champ à mettre à jour'], 400);
    }

    try {
        $sql = "UPDATE users SET " . implode(', ', $updates) . " WHERE id = :id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        jsonResponse([
            'success' => true,
            'message' => 'Utilisateur mis à jour avec succès'
        ]);

    } catch (PDOException $e) {
        error_log("Erreur mise à jour utilisateur: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la mise à jour de l\'utilisateur'], 500);
    }
}

/**
 * Supprime (désactive) un utilisateur
 * DELETE /api/users.php?action=delete&id=1
 */
function handleDeleteUser() {
    global $pdo;

    $id = $_GET['id'] ?? null;

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID utilisateur requis'], 400);
    }

    // Empêcher la suppression de son propre compte
    if ($id == $_SESSION['user_id']) {
        jsonResponse(['success' => false, 'error' => 'Vous ne pouvez pas supprimer votre propre compte'], 403);
    }

    try {
        // Désactiver l'utilisateur au lieu de le supprimer
        $stmt = $pdo->prepare("UPDATE users SET actif = 0 WHERE id = :id");
        $stmt->execute(['id' => $id]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'Utilisateur introuvable'], 404);
        }

        jsonResponse([
            'success' => true,
            'message' => 'Utilisateur désactivé avec succès'
        ]);

    } catch (PDOException $e) {
        error_log("Erreur suppression utilisateur: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la suppression de l\'utilisateur'], 500);
    }
}

/**
 * Active/désactive un utilisateur
 * PUT /api/users.php?action=toggle-active
 */
function handleToggleActive() {
    global $pdo;

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID utilisateur requis'], 400);
    }

    // Empêcher la désactivation de son propre compte
    if ($id == $_SESSION['user_id']) {
        jsonResponse(['success' => false, 'error' => 'Vous ne pouvez pas désactiver votre propre compte'], 403);
    }

    try {
        // Inverser le statut actif
        $stmt = $pdo->prepare("UPDATE users SET actif = NOT actif WHERE id = :id");
        $stmt->execute(['id' => $id]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'Utilisateur introuvable'], 404);
        }

        // Récupérer le nouveau statut
        $stmt = $pdo->prepare("SELECT actif FROM users WHERE id = :id");
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        jsonResponse([
            'success' => true,
            'message' => 'Statut modifié avec succès',
            'actif' => (bool)$user['actif']
        ]);

    } catch (PDOException $e) {
        error_log("Erreur toggle active: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la modification du statut'], 500);
    }
}

/**
 * Réinitialise le mot de passe d'un utilisateur
 * POST /api/users.php?action=reset-password
 */
function handleResetPassword() {
    global $pdo;

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    $newPassword = $input['password'] ?? null;

    if (!$id || !$newPassword) {
        jsonResponse(['success' => false, 'error' => 'ID et nouveau mot de passe requis'], 400);
    }

    if (strlen($newPassword) < 8) {
        jsonResponse(['success' => false, 'error' => 'Le mot de passe doit contenir au moins 8 caractères'], 400);
    }

    try {
        $passwordHash = password_hash($newPassword, PASSWORD_BCRYPT);

        $stmt = $pdo->prepare("UPDATE users SET password_hash = :password_hash WHERE id = :id");
        $stmt->execute([
            'password_hash' => $passwordHash,
            'id' => $id
        ]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'Utilisateur introuvable'], 404);
        }

        jsonResponse([
            'success' => true,
            'message' => 'Mot de passe réinitialisé avec succès'
        ]);

    } catch (PDOException $e) {
        error_log("Erreur reset password: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la réinitialisation du mot de passe'], 500);
    }
}

/**
 * Récupère les statistiques des utilisateurs
 * GET /api/users.php?action=stats
 */
function handleGetStats() {
    global $pdo;

    try {
        // Total utilisateurs
        $stmt = $pdo->query("SELECT COUNT(*) as total FROM users");
        $total = $stmt->fetch()['total'];

        // Utilisateurs actifs
        $stmt = $pdo->query("SELECT COUNT(*) as actifs FROM users WHERE actif = 1");
        $actifs = $stmt->fetch()['actifs'];

        // Par rôle
        $stmt = $pdo->query("SELECT role, COUNT(*) as count FROM users GROUP BY role");
        $byRole = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

        // Dernières connexions
        $stmt = $pdo->query("
            SELECT id, nom, prenom, email, role, derniere_connexion
            FROM users
            WHERE derniere_connexion IS NOT NULL
            ORDER BY derniere_connexion DESC
            LIMIT 5
        ");
        $recentLogins = $stmt->fetchAll();

        jsonResponse([
            'success' => true,
            'stats' => [
                'total' => (int)$total,
                'actifs' => (int)$actifs,
                'inactifs' => (int)($total - $actifs),
                'by_role' => $byRole,
                'recent_logins' => $recentLogins
            ]
        ]);

    } catch (PDOException $e) {
        error_log("Erreur stats: " . $e->getMessage());
        jsonResponse(['success' => false, 'error' => 'Erreur lors de la récupération des statistiques'], 500);
    }
}
