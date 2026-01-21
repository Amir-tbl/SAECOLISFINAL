<?php
/**
 * Liste toutes les commandes dans la base de données
 */

error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/config/database.php';

header('Content-Type: text/html; charset=utf-8');

echo "<h1>📦 Liste des commandes</h1>";
echo "<hr>";

try {
    $pdo = getDatabaseConnection();

    $stmt = $pdo->query("
        SELECT
            c.id,
            c.numero_commande,
            c.statut,
            c.date_envoi_bc,
            f.nom AS fournisseur_nom,
            f.email AS fournisseur_email,
            u.nom AS demandeur_nom
        FROM commandes c
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        LEFT JOIN users u ON c.demandeur_id = u.id
        ORDER BY c.id DESC
        LIMIT 20
    ");

    $commandes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if (empty($commandes)) {
        echo "<p style='color:red;'>❌ Aucune commande trouvée dans la base de données</p>";
        exit;
    }

    echo "<p>✅ <strong>" . count($commandes) . " commande(s) trouvée(s)</strong></p>";
    echo "<table border='1' cellpadding='10' style='border-collapse:collapse; width:100%;'>";
    echo "<tr style='background:#1E2A52; color:white;'>";
    echo "<th>ID</th>";
    echo "<th>Numéro</th>";
    echo "<th>Statut</th>";
    echo "<th>Fournisseur</th>";
    echo "<th>Email fournisseur</th>";
    echo "<th>Date envoi BC</th>";
    echo "<th>Peut relancer?</th>";
    echo "</tr>";

    foreach ($commandes as $cmd) {
        $peutRelancer = in_array($cmd['statut'], ['bc_envoye', 'expediee']);
        $bgColor = $peutRelancer ? '#d4edda' : '#f8f9fa';

        echo "<tr style='background:{$bgColor};'>";
        echo "<td><strong>{$cmd['id']}</strong></td>";
        echo "<td>{$cmd['numero_commande']}</td>";
        echo "<td>{$cmd['statut']}</td>";
        echo "<td>{$cmd['fournisseur_nom']}</td>";
        echo "<td>{$cmd['fournisseur_email']}</td>";
        echo "<td>" . ($cmd['date_envoi_bc'] ?? '<em>Non envoyé</em>') . "</td>";
        echo "<td>" . ($peutRelancer ? '✅ OUI' : '❌ Non') . "</td>";
        echo "</tr>";
    }

    echo "</table>";

    echo "<hr>";
    echo "<h3>ℹ️ Légende</h3>";
    echo "<ul>";
    echo "<li><strong>Fond vert</strong> : Commandes qui peuvent être relancées (statut = bc_envoye ou expediee)</li>";
    echo "<li><strong>Fond gris</strong> : Commandes qui ne peuvent pas être relancées (autre statut)</li>";
    echo "</ul>";

    echo "<hr>";
    echo "<h3>🔧 Pour tester la relance</h3>";
    echo "<p>Trouvez une commande avec fond vert ci-dessus, puis modifiez le fichier <code>test-relance-debug.php</code> :</p>";
    echo "<pre style='background:#f0f0f0; padding:10px;'>\$orderId = X; // Remplacez X par un ID valide ci-dessus</pre>";

} catch (Exception $e) {
    echo "<h2 style='color:red;'>❌ ERREUR:</h2>";
    echo "<pre>" . htmlspecialchars($e->getMessage()) . "</pre>";
}
?>
