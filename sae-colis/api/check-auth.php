<?php
/**
 * Middleware de vérification d'authentification
 * À inclure en haut de chaque page protégée
 *
 * Usage:
 * require_once __DIR__ . '/../api/check-auth.php';
 * checkAuth('agent'); // Vérifie que l'utilisateur est un agent
 */

session_start();

/**
 * Vérifie si l'utilisateur est authentifié et a le bon rôle
 * @param string|array $allowedRoles Rôle(s) autorisé(s)
 * @param bool $redirect Si true, redirige vers login. Si false, retourne false
 * @return bool True si autorisé, false sinon
 */
function checkAuth($allowedRoles = null, $redirect = true) {
    // Vérifier si l'utilisateur est connecté
    if (!isset($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
        if ($redirect) {
            header('Location: /login.html');
            exit;
        }
        return false;
    }

    // Si aucun rôle spécifique n'est requis, l'utilisateur est authentifié
    if ($allowedRoles === null) {
        return true;
    }

    // Convertir en tableau si c'est une chaîne
    if (!is_array($allowedRoles)) {
        $allowedRoles = [$allowedRoles];
    }

    // SuperAdmin a accès à tout
    if ($_SESSION['role'] === 'superadmin') {
        return true;
    }

    // Vérifier si le rôle de l'utilisateur est autorisé
    if (!in_array($_SESSION['role'], $allowedRoles)) {
        if ($redirect) {
            // Rediriger vers le dashboard approprié
            header('Location: ' . getDashboardUrl($_SESSION['role']));
            exit;
        }
        return false;
    }

    return true;
}

/**
 * Retourne l'URL du dashboard selon le rôle
 */
function getDashboardUrl($role) {
    switch ($role) {
        case 'agent':
            return '/agent/index.html';
        case 'sf':
            return '/sf/index.html';
        case 'directeur':
            return '/directeur/index.html';
        case 'crit':
            return '/crit/index.html';
        case 'superadmin':
            return '/superadmin/index.html';
        default:
            return '/login.html';
    }
}

/**
 * Retourne les informations de l'utilisateur connecté
 * @return array|null
 */
function getCurrentUser() {
    if (!isset($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
        return null;
    }

    return [
        'id' => $_SESSION['user_id'],
        'email' => $_SESSION['email'],
        'nom' => $_SESSION['nom'],
        'prenom' => $_SESSION['prenom'],
        'role' => $_SESSION['role'],
        'departement' => $_SESSION['departement']
    ];
}

/**
 * Vérifie si l'utilisateur a un rôle spécifique
 * @param string|array $roles
 * @return bool
 */
function hasRole($roles) {
    if (!isset($_SESSION['role'])) {
        return false;
    }

    if (!is_array($roles)) {
        $roles = [$roles];
    }

    return in_array($_SESSION['role'], $roles) || $_SESSION['role'] === 'superadmin';
}
