<?php
/**
 * Corriger la table historique_commandes en ajoutant la colonne manquante
 */

error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/config/database.php';

header('Content-Type: text/html; charset=utf-8');

echo "<h1>🔧 Correction de la table historique_commandes</h1>";
echo "<hr>";

try {
    $pdo = getDatabaseConnection();

    echo "<h3>📝 Ajout de la colonne utilisateur_id...</h3>";

    // Vérifier si la colonne existe déjà
    $stmt = $pdo->query("SHOW COLUMNS FROM historique_commandes LIKE 'utilisateur_id'");
    $columnExists = $stmt->rowCount() > 0;

    if ($columnExists) {
        echo "<p style='color:orange;'>⚠️ La colonne 'utilisateur_id' existe déjà!</p>";
    } else {
        // Ajouter la colonne
        $sql = "ALTER TABLE `historique_commandes` ADD COLUMN `utilisateur_id` INT NOT NULL AFTER `nouveau_statut`";
        $pdo->exec($sql);
        echo "<p style='color:green;'>✅ Colonne 'utilisateur_id' ajoutée avec succès!</p>";
    }

    // Ajouter la clé étrangère si elle n'existe pas
    echo "<h3>🔗 Ajout de la clé étrangère...</h3>";

    try {
        $sql = "ALTER TABLE `historique_commandes`
                ADD CONSTRAINT `fk_historique_utilisateur`
                FOREIGN KEY (`utilisateur_id`) REFERENCES `users`(`id`) ON DELETE CASCADE";
        $pdo->exec($sql);
        echo "<p style='color:green;'>✅ Clé étrangère ajoutée avec succès!</p>";
    } catch (Exception $e) {
        if (strpos($e->getMessage(), 'Duplicate key') !== false || strpos($e->getMessage(), 'already exists') !== false) {
            echo "<p style='color:orange;'>⚠️ La clé étrangère existe déjà</p>";
        } else {
            echo "<p style='color:orange;'>⚠️ Impossible d'ajouter la clé étrangère (ce n'est pas critique):</p>";
            echo "<pre style='font-size:12px;'>" . htmlspecialchars($e->getMessage()) . "</pre>";
        }
    }

    echo "<hr>";
    echo "<h2 style='color:green;'>✅ Table corrigée avec succès!</h2>";

    // Vérifier la structure finale
    echo "<h3>📋 Structure finale de la table:</h3>";
    $stmt = $pdo->query("DESCRIBE historique_commandes");
    $columns = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo "<table border='1' cellpadding='8' style='border-collapse:collapse;'>";
    echo "<tr style='background:#1E2A52; color:white;'>";
    echo "<th>Colonne</th><th>Type</th><th>Null</th><th>Clé</th>";
    echo "</tr>";

    foreach ($columns as $col) {
        $highlight = ($col['Field'] === 'utilisateur_id') ? 'background:#d4edda;' : '';
        echo "<tr style='$highlight'>";
        echo "<td><strong>{$col['Field']}</strong></td>";
        echo "<td>{$col['Type']}</td>";
        echo "<td>{$col['Null']}</td>";
        echo "<td>{$col['Key']}</td>";
        echo "</tr>";
    }

    echo "</table>";

    echo "<hr>";
    echo "<h3>🎉 Tout est prêt!</h3>";
    echo "<p>Vous pouvez maintenant:</p>";
    echo "<ol>";
    echo "<li>Retourner sur l'interface Agent</li>";
    echo "<li>Cliquer sur <strong>⏰ Relancer le fournisseur</strong></li>";
    echo "<li>Vous devriez voir le message de succès ✅</li>";
    echo "</ol>";

    echo "<p><a href='/sae-colis/public/agent/index.html' style='display:inline-block; padding:10px 20px; background:#10b981; color:white; text-decoration:none; border-radius:6px;'>➡️ Retour à l'interface Agent</a></p>";

} catch (Exception $e) {
    echo "<h2 style='color:red;'>❌ ERREUR:</h2>";
    echo "<pre style='background:#fee; padding:15px; border-left:4px solid red;'>";
    echo htmlspecialchars($e->getMessage());
    echo "</pre>";

    echo "<h3>🔧 Solution manuelle:</h3>";
    echo "<p>Copiez et exécutez ce SQL dans phpMyAdmin:</p>";
    echo "<pre style='background:#f0f0f0; padding:15px;'>";
    echo "ALTER TABLE `historique_commandes` ADD COLUMN `utilisateur_id` INT NOT NULL AFTER `nouveau_statut`;";
    echo "</pre>";
}
?>
