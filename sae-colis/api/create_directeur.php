<?php
/**
 * Script temporaire pour créer le compte Directeur
 */

require_once __DIR__ . '/config/db.php';

try {
    // Vérifier si le directeur existe déjà
    $stmt = $pdo->prepare('SELECT * FROM utilisateurs WHERE email = ?');
    $stmt->execute(['laurent.petit@univ-paris13.fr']);
    $directeur = $stmt->fetch();

    if ($directeur) {
        echo "✅ Le compte Directeur existe déjà:\n";
        echo "   ID: {$directeur['id']}\n";
        echo "   Nom: {$directeur['nom']}\n";
        echo "   Email: {$directeur['email']}\n";
        echo "   Rôle: {$directeur['role']}\n";
        exit(0);
    }

    // Créer le compte Directeur
    echo "📝 Création du compte Directeur...\n";

    $password = password_hash('Test@2025', PASSWORD_BCRYPT);

    $stmt = $pdo->prepare("
        INSERT INTO utilisateurs (nom, email, password, role, departement, telephone, created_at)
        VALUES (?, ?, ?, ?, ?, ?, NOW())
    ");

    $result = $stmt->execute([
        'Dr. Laurent Petit',
        'laurent.petit@univ-paris13.fr',
        $password,
        'directeur',
        'Direction IUT Villetaneuse',
        '+33 1 49 40 40 00'
    ]);

    if ($result) {
        $newId = $pdo->lastInsertId();
        echo "✅ Compte Directeur créé avec succès!\n";
        echo "   ID: {$newId}\n";
        echo "   Email: laurent.petit@univ-paris13.fr\n";
        echo "   Mot de passe: Test@2025\n";
        echo "   Rôle: directeur\n";
    } else {
        echo "❌ Erreur lors de la création du compte\n";
        exit(1);
    }

} catch (Exception $e) {
    echo "❌ Erreur: " . $e->getMessage() . "\n";
    exit(1);
}
