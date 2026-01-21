<?php
// Vérifier que l'utilisateur est connecté
session_start();

if (!isset($_SESSION['user_id'])) {
    header('Location: /sae-colis/public/login.html');
    exit;
}

// Optionnel : vérifier que l'utilisateur a le bon rôle
function checkRole($allowedRoles) {
    if (!in_array($_SESSION['user_role'], $allowedRoles)) {
        header('Location: /sae-colis/public/login.html');
        exit;
    }
}
