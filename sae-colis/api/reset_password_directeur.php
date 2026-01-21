<?php
/**
 * Script pour réinitialiser le mot de passe du Directeur
 */

require_once __DIR__ . '/db.php';

try {
    // Générer le hash correct pour Test@2025
    $password = 'Test@2025';
    $hash = password_hash($password, PASSWORD_BCRYPT);

    echo "Hash généré pour '$password': $hash\n\n";

    // Mettre à jour le compte
    $stmt = $pdo->prepare("
        UPDATE users
        SET password_hash = :password_hash
        WHERE email = 'laurent.petit@univ-paris13.fr'
    ");

    $result = $stmt->execute(['password_hash' => $hash]);

    if ($result) {
        echo "✅ Mot de passe mis à jour avec succès!\n";
        echo "Email: laurent.petit@univ-paris13.fr\n";
        echo "Mot de passe: Test@2025\n";
    } else {
        echo "❌ Erreur lors de la mise à jour\n";
    }

} catch (Exception $e) {
    echo "❌ Erreur: " . $e->getMessage() . "\n";
}
