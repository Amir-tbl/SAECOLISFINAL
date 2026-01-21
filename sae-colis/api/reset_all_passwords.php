<?php
/**
 * Script pour réinitialiser tous les mots de passe de test
 */

require_once __DIR__ . '/db.php';

try {
    $password = 'Test@2025';
    $hash = password_hash($password, PASSWORD_BCRYPT);

    $users = [
        'marie.dubois@univ-paris13.fr' => 'SF - Marie Dubois',
        'marie.dupont@univ-paris13.fr' => 'SF - Marie Dupont',
        'laurent.petit@univ-paris13.fr' => 'Directeur - Laurent Petit',
        'franck.butelle@univ-paris13.fr' => 'Agent - Franck Butelle'
    ];

    foreach ($users as $email => $nom) {
        $stmt = $pdo->prepare("
            UPDATE users
            SET password_hash = :password_hash
            WHERE email = :email
        ");

        $result = $stmt->execute([
            'password_hash' => $hash,
            'email' => $email
        ]);

        if ($result) {
            echo "✅ $nom ($email) - mot de passe mis à jour\n";
        }
    }

    echo "\n🔑 Mot de passe pour tous: Test@2025\n";

} catch (Exception $e) {
    echo "❌ Erreur: " . $e->getMessage() . "\n";
}
