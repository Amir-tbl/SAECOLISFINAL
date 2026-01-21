<?php
/**
 * Vérifier la structure de la table historique_commandes
 */

error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/config/database.php';

header('Content-Type: text/html; charset=utf-8');

echo "<h1>🔍 Vérification de la table historique_commandes</h1>";
echo "<hr>";

try {
    $pdo = getDatabaseConnection();

    // Vérifier si la table existe
    $stmt = $pdo->query("SHOW TABLES LIKE 'historique_commandes'");
    $tableExists = $stmt->rowCount() > 0;

    if (!$tableExists) {
        echo "<h2 style='color:red;'>❌ La table 'historique_commandes' n'existe pas!</h2>";
        echo "<p>C'est pour ça que vous avez l'erreur 500. Le script essaie d'insérer dans une table qui n'existe pas.</p>";

        echo "<h3>🔧 Solution: Créer la table</h3>";
        echo "<p>Exécutez ce SQL dans phpMyAdmin ou votre client MySQL:</p>";
        echo "<pre style='background:#f0f0f0; padding:15px; border-left:4px solid #1E2A52;'>";
        echo "CREATE TABLE IF NOT EXISTS `historique_commandes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `commande_id` INT NOT NULL,
  `ancien_statut` VARCHAR(50),
  `nouveau_statut` VARCHAR(50),
  `utilisateur_id` INT NOT NULL,
  `commentaire` TEXT,
  `date_modification` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`utilisateur_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;";
        echo "</pre>";
        exit;
    }

    echo "<p style='color:green;'>✅ La table 'historique_commandes' existe</p>";

    // Vérifier les colonnes
    $stmt = $pdo->query("DESCRIBE historique_commandes");
    $columns = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo "<h3>📋 Structure de la table:</h3>";
    echo "<table border='1' cellpadding='8' style='border-collapse:collapse;'>";
    echo "<tr style='background:#1E2A52; color:white;'>";
    echo "<th>Colonne</th><th>Type</th><th>Null</th><th>Clé</th><th>Défaut</th>";
    echo "</tr>";

    $requiredColumns = ['commande_id', 'ancien_statut', 'nouveau_statut', 'utilisateur_id', 'commentaire'];
    $foundColumns = [];

    foreach ($columns as $col) {
        echo "<tr>";
        echo "<td><strong>{$col['Field']}</strong></td>";
        echo "<td>{$col['Type']}</td>";
        echo "<td>{$col['Null']}</td>";
        echo "<td>{$col['Key']}</td>";
        echo "<td>" . ($col['Default'] ?? '<em>NULL</em>') . "</td>";
        echo "</tr>";

        $foundColumns[] = $col['Field'];
    }

    echo "</table>";

    echo "<h3>🔎 Vérification des colonnes requises:</h3>";
    echo "<ul>";

    $allColumnsExist = true;
    foreach ($requiredColumns as $reqCol) {
        if (in_array($reqCol, $foundColumns)) {
            echo "<li style='color:green;'>✅ <code>$reqCol</code> existe</li>";
        } else {
            echo "<li style='color:red;'>❌ <code>$reqCol</code> manquante!</li>";
            $allColumnsExist = false;
        }
    }

    echo "</ul>";

    if (!$allColumnsExist) {
        echo "<h3 style='color:red;'>⚠️ Il manque des colonnes!</h3>";
        echo "<p>Exécutez ces commandes SQL pour ajouter les colonnes manquantes:</p>";
        echo "<pre style='background:#f0f0f0; padding:15px;'>";
        foreach ($requiredColumns as $reqCol) {
            if (!in_array($reqCol, $foundColumns)) {
                if ($reqCol === 'commentaire') {
                    echo "ALTER TABLE `historique_commandes` ADD COLUMN `$reqCol` TEXT;\n";
                } else {
                    echo "ALTER TABLE `historique_commandes` ADD COLUMN `$reqCol` VARCHAR(100);\n";
                }
            }
        }
        echo "</pre>";
    } else {
        echo "<h3 style='color:green;'>✅ Toutes les colonnes requises sont présentes!</h3>";

        // Tester une insertion
        echo "<h3>🧪 Test d'insertion...</h3>";

        try {
            $stmt = $pdo->prepare("
                INSERT INTO historique_commandes (commande_id, ancien_statut, nouveau_statut, utilisateur_id, commentaire)
                VALUES (:commande_id, :ancien_statut, :nouveau_statut, :utilisateur_id, :commentaire)
            ");

            $testData = [
                'commande_id' => 1,
                'ancien_statut' => 'test',
                'nouveau_statut' => 'test',
                'utilisateur_id' => 1,
                'commentaire' => 'Test d\'insertion depuis le script de vérification'
            ];

            $stmt->execute($testData);

            $insertId = $pdo->lastInsertId();

            echo "<p style='color:green;'>✅ Insertion réussie! (ID: $insertId)</p>";

            // Supprimer le test
            $pdo->exec("DELETE FROM historique_commandes WHERE id = $insertId");
            echo "<p style='color:gray;'>🗑️ Enregistrement de test supprimé</p>";

        } catch (Exception $e) {
            echo "<p style='color:red;'>❌ Erreur lors de l'insertion:</p>";
            echo "<pre style='background:#fee; padding:10px;'>" . htmlspecialchars($e->getMessage()) . "</pre>";
        }
    }

} catch (Exception $e) {
    echo "<h2 style='color:red;'>❌ ERREUR:</h2>";
    echo "<pre>" . htmlspecialchars($e->getMessage()) . "</pre>";
}
?>
