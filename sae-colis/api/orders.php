<?php
/**
 * API Gestion des Commandes - SAE-Colis
 * Endpoints pour créer, lister, modifier, supprimer les commandes
 */

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Gestion preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/test-mode.php';

// Activer le mode test si configuré
initTestSession();
showTestModeWarning();

// Fonction helper pour réponses JSON
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Vérifier authentification
function checkAuth($pdo) {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['success' => false, 'error' => 'Non authentifié'], 401);
    }

    // Vérifier que l'utilisateur existe et est actif
    $stmt = $pdo->prepare("SELECT id, role, actif FROM users WHERE id = :id");
    $stmt->execute(['id' => $_SESSION['user_id']]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !$user['actif']) {
        session_destroy();
        jsonResponse(['success' => false, 'error' => 'Session invalide'], 401);
    }

    return $user;
}

// Vérifier que l'utilisateur a un rôle spécifique
function checkRole($user, $allowedRoles) {
    if (!in_array($user['role'], $allowedRoles)) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé'], 403);
    }
}

// ================================================================
// LISTE DES COMMANDES
// Accessible par: tous les rôles (avec filtres selon rôle)
// ================================================================
function handleListOrders($pdo, $user) {
    $role = $user['role'];
    $userId = $user['id'];

    // Construction requête selon rôle
    $sql = "
        SELECT
            c.*,
            d.nom AS demandeur_nom,
            d.prenom AS demandeur_prenom,
            d.departement AS demandeur_departement,
            f.nom AS fournisseur_nom,
            (SELECT COUNT(*) FROM articles WHERE commande_id = c.id) AS nb_articles,
            (SELECT COUNT(*) FROM pieces_jointes WHERE commande_id = c.id) AS nb_pieces_jointes,
            CASE
                WHEN c.statut NOT IN ('livree', 'payee', 'refusee')
                     AND c.date_livraison_estimee < CURDATE()
                THEN 1
                ELSE 0
            END AS en_retard
        FROM commandes c
        LEFT JOIN users d ON c.demandeur_id = d.id
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        WHERE 1=1
    ";

    $params = [];

    // Filtres selon rôle
    if ($role === 'agent') {
        // Agent: voir uniquement ses propres commandes
        $sql .= " AND c.demandeur_id = :user_id";
        $params['user_id'] = $userId;
    }
    // SF, Directeur, CRIT, SuperAdmin: voir toutes les commandes

    // Filtres optionnels
    if (isset($_GET['statut']) && $_GET['statut'] !== '') {
        $sql .= " AND c.statut = :statut";
        $params['statut'] = $_GET['statut'];
    }

    if (isset($_GET['search']) && trim($_GET['search']) !== '') {
        $search = '%' . trim($_GET['search']) . '%';
        $sql .= " AND (
            c.numero_commande LIKE :search
            OR c.description LIKE :search
            OR f.nom LIKE :search
            OR CONCAT(d.prenom, ' ', d.nom) LIKE :search
        )";
        $params['search'] = $search;
    }

    if (isset($_GET['urgent']) && $_GET['urgent'] === '1') {
        $sql .= " AND c.urgent = 1";
    }

    // Tri par date de création décroissante
    $sql .= " ORDER BY c.date_creation DESC, c.id DESC";

    // Pagination
    $page = max(1, intval($_GET['page'] ?? 1));
    $perPage = 50;
    $offset = ($page - 1) * $perPage;

    $sql .= " LIMIT :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);

    // Bind des paramètres
    foreach ($params as $key => $value) {
        $stmt->bindValue(":$key", $value);
    }
    $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);

    $stmt->execute();
    $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Compter total pour pagination
    $sqlCount = str_replace('SELECT c.*,', 'SELECT COUNT(*) as total', $sql);
    $sqlCount = preg_replace('/ORDER BY.*$/s', '', $sqlCount);
    $sqlCount = preg_replace('/LIMIT.*$/s', '', $sqlCount);

    $stmtCount = $pdo->prepare($sqlCount);
    foreach ($params as $key => $value) {
        $stmtCount->bindValue(":$key", $value);
    }
    $stmtCount->execute();
    $total = $stmtCount->fetchColumn();

    jsonResponse([
        'success' => true,
        'orders' => $orders,
        'pagination' => [
            'page' => $page,
            'perPage' => $perPage,
            'total' => (int)$total,
            'totalPages' => ceil($total / $perPage)
        ]
    ]);
}

// ================================================================
// DÉTAILS D'UNE COMMANDE
// ================================================================
function handleGetOrder($pdo, $user) {
    $orderId = intval($_GET['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Récupérer la commande
    $stmt = $pdo->prepare("
        SELECT
            c.*,
            d.nom AS demandeur_nom,
            d.prenom AS demandeur_prenom,
            d.email AS demandeur_email,
            d.departement AS demandeur_departement,
            f.nom AS fournisseur_nom,
            f.email AS fournisseur_email,
            f.telephone AS fournisseur_telephone,
            vsf.nom AS valideur_sf_nom,
            vsf.prenom AS valideur_sf_prenom,
            vdir.nom AS valideur_directeur_nom,
            vdir.prenom AS valideur_directeur_prenom
        FROM commandes c
        LEFT JOIN users d ON c.demandeur_id = d.id
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        LEFT JOIN users vsf ON c.valide_par = vsf.id
        LEFT JOIN users vdir ON c.signe_par = vdir.id
        WHERE c.id = :id
    ");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    // Vérifier les droits d'accès
    if ($user['role'] === 'agent' && $order['demandeur_id'] != $user['id']) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé à cette commande'], 403);
    }

    // Récupérer les articles
    $stmt = $pdo->prepare("
        SELECT * FROM articles
        WHERE commande_id = :id
        ORDER BY id
    ");
    $stmt->execute(['id' => $orderId]);
    $articles = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Récupérer l'historique
    $stmt = $pdo->prepare("
        SELECT
            h.*,
            u.nom AS user_nom,
            u.prenom AS user_prenom,
            u.role AS user_role
        FROM historique_commandes h
        LEFT JOIN users u ON h.user_id = u.id
        WHERE h.commande_id = :id
        ORDER BY h.date_action DESC
    ");
    $stmt->execute(['id' => $orderId]);
    $historique = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Récupérer les pièces jointes
    $stmt = $pdo->prepare("
        SELECT * FROM pieces_jointes
        WHERE commande_id = :id
        ORDER BY date_ajout DESC
    ");
    $stmt->execute(['id' => $orderId]);
    $piecesJointes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse([
        'success' => true,
        'order' => $order,
        'articles' => $articles,
        'historique' => $historique,
        'pieces_jointes' => $piecesJointes
    ]);
}

// ================================================================
// CRÉER UNE COMMANDE
// Accessible par: Agent
// ================================================================
function handleCreateOrder($pdo, $user) {
    checkRole($user, ['agent']);

    $input = json_decode(file_get_contents('php://input'), true);

    // Validation des champs requis
    $required = ['fournisseur_id', 'description', 'lieu_livraison', 'date_livraison_estimee', 'articles'];
    foreach ($required as $field) {
        if (!isset($input[$field]) || (is_string($input[$field]) && trim($input[$field]) === '')) {
            jsonResponse(['success' => false, 'error' => "Le champ '$field' est requis"], 400);
        }
    }

    if (!is_array($input['articles']) || count($input['articles']) === 0) {
        jsonResponse(['success' => false, 'error' => 'Au moins un article est requis'], 400);
    }

    // Vérifier que le fournisseur existe
    $stmt = $pdo->prepare("SELECT id FROM fournisseurs WHERE id = :id AND actif = 1");
    $stmt->execute(['id' => $input['fournisseur_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['success' => false, 'error' => 'Fournisseur invalide'], 400);
    }

    try {
        $pdo->beginTransaction();

        // Générer numéro de commande
        $year = date('Y');
        $stmt = $pdo->prepare("
            SELECT COALESCE(MAX(CAST(SUBSTRING(numero_commande, 9) AS UNSIGNED)), 0) + 1 AS next_num
            FROM commandes
            WHERE numero_commande LIKE :pattern
        ");
        $stmt->execute(['pattern' => "BC-$year-%"]);
        $nextNum = $stmt->fetchColumn();
        $numeroCommande = sprintf('BC-%s-%04d', $year, $nextNum);

        // Insérer la commande
        $stmt = $pdo->prepare("
            INSERT INTO commandes (
                numero_commande, demandeur_id, fournisseur_id, statut,
                description, lieu_livraison, date_livraison_estimee,
                urgent, date_creation
            ) VALUES (
                :numero, :demandeur, :fournisseur, 'brouillon',
                :description, :lieu, :date_livraison,
                :urgent, CURDATE()
            )
        ");
        $stmt->execute([
            'numero' => $numeroCommande,
            'demandeur' => $user['id'],
            'fournisseur' => $input['fournisseur_id'],
            'description' => trim($input['description']),
            'lieu' => trim($input['lieu_livraison']),
            'date_livraison' => $input['date_livraison_estimee'],
            'urgent' => isset($input['urgent']) && $input['urgent'] ? 1 : 0
        ]);

        $commandeId = $pdo->lastInsertId();

        // Insérer les articles
        $stmtArticle = $pdo->prepare("
            INSERT INTO articles (
                commande_id, designation, quantite, prix_unitaire, tva_taux, total_ttc
            ) VALUES (
                :commande_id, :designation, :quantite, :prix_unitaire, :tva_taux, :total_ttc
            )
        ");

        $totalHT = 0;
        $totalTVA = 0;
        $totalTTC = 0;

        foreach ($input['articles'] as $article) {
            // Validation article
            if (!isset($article['designation'], $article['quantite'], $article['prix_unitaire'], $article['tva_taux'])) {
                throw new Exception('Article invalide : champs manquants');
            }

            $qty = floatval($article['quantite']);
            $pu = floatval($article['prix_unitaire']);
            $tva = floatval($article['tva_taux']);

            if ($qty <= 0 || $pu < 0 || $tva < 0) {
                throw new Exception('Article invalide : valeurs négatives ou nulles');
            }

            // Calculs
            $articleHT = $qty * $pu;
            $articleTVA = $articleHT * ($tva / 100);
            $articleTTC = $articleHT + $articleTVA;

            $totalHT += $articleHT;
            $totalTVA += $articleTVA;
            $totalTTC += $articleTTC;

            $stmtArticle->execute([
                'commande_id' => $commandeId,
                'designation' => trim($article['designation']),
                'quantite' => $qty,
                'prix_unitaire' => $pu,
                'tva_taux' => $tva,
                'total_ttc' => $articleTTC
            ]);
        }

        // Mettre à jour les totaux de la commande
        $stmt = $pdo->prepare("
            UPDATE commandes
            SET montant_ht = :ht, montant_tva = :tva, montant_ttc = :ttc
            WHERE id = :id
        ");
        $stmt->execute([
            'ht' => $totalHT,
            'tva' => $totalTVA,
            'ttc' => $totalTTC,
            'id' => $commandeId
        ]);

        // Ajouter à l'historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, NULL, 'brouillon', 'Commande créée', :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $commandeId,
            'user_id' => $user['id'],
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande créée avec succès',
            'order_id' => $commandeId,
            'numero_commande' => $numeroCommande
        ], 201);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur création commande: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// SOUMETTRE UNE COMMANDE (brouillon -> en_attente_validation)
// Accessible par: Agent (propriétaire uniquement)
// ================================================================
function handleSubmitOrder($pdo, $user) {
    checkRole($user, ['agent']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe et appartient à l'agent
    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if ($order['demandeur_id'] != $user['id']) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé'], 403);
    }

    if ($order['statut'] !== 'brouillon') {
        jsonResponse(['success' => false, 'error' => 'Seules les commandes en brouillon peuvent être soumises'], 400);
    }

    try {
        $pdo->beginTransaction();

        // Changer le statut
        $stmt = $pdo->prepare("
            UPDATE commandes
            SET statut = 'en_attente_validation'
            WHERE id = :id
        ");
        $stmt->execute(['id' => $orderId]);

        // Historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, 'brouillon', 'en_attente_validation', :commentaire, :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'commentaire' => $input['commentaire'] ?? 'Commande soumise pour validation',
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        // TODO: Créer notification pour le SF

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande soumise pour validation'
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// VALIDER UNE COMMANDE (SF)
// ================================================================
function handleValidateOrder($pdo, $user) {
    checkRole($user, ['sf', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);
    $approved = $input['approved'] ?? true;

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if ($order['statut'] !== 'en_attente_validation') {
        jsonResponse(['success' => false, 'error' => 'Cette commande ne peut pas être validée dans son état actuel'], 400);
    }

    try {
        $pdo->beginTransaction();

        if ($approved) {
            // Validation approuvée → Envoi au Directeur pour signature
            $stmt = $pdo->prepare("
                UPDATE commandes
                SET statut = 'en_attente_signature',
                    valide_par = :user_id,
                    date_validation = CURDATE()
                WHERE id = :id
            ");
            $stmt->execute([
                'id' => $orderId,
                'user_id' => $user['id']
            ]);

            $newStatut = 'en_attente_signature';
            $message = 'Commande validée par le Service Financier - En attente de signature du Directeur';

        } else {
            // Validation refusée
            $commentaireRefus = $input['commentaire_refus'] ?? 'Refusée';

            $stmt = $pdo->prepare("
                UPDATE commandes
                SET statut = 'refusee',
                    commentaire_refus = :commentaire
                WHERE id = :id
            ");
            $stmt->execute([
                'id' => $orderId,
                'commentaire' => $commentaireRefus
            ]);

            $newStatut = 'refusee';
            $message = 'Commande refusée: ' . $commentaireRefus;
        }

        // Historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, 'en_attente_validation', :nouveau_statut, :commentaire, :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'nouveau_statut' => $newStatut,
            'commentaire' => $message,
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => $message
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// SIGNER UNE COMMANDE (DIRECTEUR)
// ================================================================
function handleSignOrder($pdo, $user) {
    checkRole($user, ['directeur', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);
    $approved = $input['approved'] ?? true;

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if ($order['statut'] !== 'en_attente_signature') {
        jsonResponse(['success' => false, 'error' => 'Cette commande ne peut pas être signée dans son état actuel'], 400);
    }

    try {
        $pdo->beginTransaction();

        if ($approved) {
            // Signature approuvée → Prête pour envoi du BC
            $stmt = $pdo->prepare("
                UPDATE commandes
                SET statut = 'signee',
                    signe_par = :user_id,
                    date_signature = CURDATE()
                WHERE id = :id
            ");
            $stmt->execute([
                'id' => $orderId,
                'user_id' => $user['id']
            ]);

            $newStatut = 'signee';
            $message = 'Commande signée par le Directeur - Prête pour envoi du BC';

        } else {
            // Signature refusée
            $commentaireRefus = $input['commentaire_refus'] ?? 'Signature refusée';

            $stmt = $pdo->prepare("
                UPDATE commandes
                SET statut = 'refusee',
                    commentaire_refus = :commentaire
                WHERE id = :id
            ");
            $stmt->execute([
                'id' => $orderId,
                'commentaire' => $commentaireRefus
            ]);

            $newStatut = 'refusee';
            $message = 'Commande refusée par le Directeur: ' . $commentaireRefus;
        }

        // Historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, 'en_attente_signature', :nouveau_statut, :commentaire, :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'nouveau_statut' => $newStatut,
            'commentaire' => $message,
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => $message
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// SUPPRIMER UNE COMMANDE
// Accessible par: Agent (propriétaire uniquement)
// Seulement si statut = brouillon ou en_attente_validation
// ================================================================
function handleDeleteOrder($pdo, $user) {
    checkRole($user, ['agent']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe et appartient à l'agent
    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if ($order['demandeur_id'] != $user['id']) {
        jsonResponse(['success' => false, 'error' => 'Accès refusé'], 403);
    }

    // Vérifier que le statut permet la suppression
    if (!in_array($order['statut'], ['brouillon', 'en_attente_validation'])) {
        jsonResponse([
            'success' => false,
            'error' => 'Impossible de supprimer une commande avec le statut "' . $order['statut'] . '". Seules les commandes en brouillon ou en attente de validation peuvent être supprimées.'
        ], 400);
    }

    try {
        $pdo->beginTransaction();

        // Supprimer l'historique
        $stmt = $pdo->prepare("DELETE FROM historique_commandes WHERE commande_id = :id");
        $stmt->execute(['id' => $orderId]);

        // Supprimer les articles
        $stmt = $pdo->prepare("DELETE FROM articles WHERE commande_id = :id");
        $stmt->execute(['id' => $orderId]);

        // Supprimer les pièces jointes (si présentes)
        $stmt = $pdo->prepare("DELETE FROM pieces_jointes WHERE commande_id = :id");
        $stmt->execute(['id' => $orderId]);

        // Supprimer la commande
        $stmt = $pdo->prepare("DELETE FROM commandes WHERE id = :id");
        $stmt->execute(['id' => $orderId]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande ' . $order['numero_commande'] . ' supprimée avec succès'
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur suppression: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// METTRE À JOUR UNE COMMANDE (SUPERADMIN)
// Permet de modifier département, lieu et date de livraison
// ================================================================
function handleUpdateOrder($pdo, $user) {
    checkRole($user, ['superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe
    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    try {
        $pdo->beginTransaction();

        // Préparer les champs à mettre à jour
        $updates = [];
        $params = ['id' => $orderId];

        if (isset($input['departement']) && trim($input['departement']) !== '') {
            // Mettre à jour le département de l'utilisateur
            $stmt = $pdo->prepare("UPDATE users SET departement = :departement WHERE id = :user_id");
            $stmt->execute([
                'departement' => trim($input['departement']),
                'user_id' => $order['demandeur_id']
            ]);
        }

        if (isset($input['lieu_livraison'])) {
            $updates[] = "lieu_livraison = :lieu_livraison";
            $params['lieu_livraison'] = trim($input['lieu_livraison']);
        }

        if (isset($input['date_livraison_estimee'])) {
            $updates[] = "date_livraison_estimee = :date_livraison_estimee";
            $params['date_livraison_estimee'] = $input['date_livraison_estimee'];
        }

        // Mettre à jour la commande si nécessaire
        if (count($updates) > 0) {
            $sql = "UPDATE commandes SET " . implode(', ', $updates) . " WHERE id = :id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
        }

        // Ajouter à l'historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, :ancien_statut, :nouveau_statut, 'Modification par SuperAdmin', :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'ancien_statut' => $order['statut'],
            'nouveau_statut' => $order['statut'],
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande mise à jour avec succès'
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// MARQUER COMMANDE COMME REÇUE (CRIT)
// ================================================================
function handleMarkReceived($pdo, $user) {
    checkRole($user, ['crit', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe
    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if (!in_array($order['statut'], ['bc_envoye', 'expediee'])) {
        jsonResponse(['success' => false, 'error' => 'Seules les commandes avec BC envoyé ou expédiées peuvent être marquées comme reçues'], 400);
    }

    try {
        $pdo->beginTransaction();

        // Mettre à jour le statut et la date de réception
        $stmt = $pdo->prepare("
            UPDATE commandes
            SET statut = 'recue_iut',
                date_reception_iut = CURDATE(),
                receptionne_par = :user_id
            WHERE id = :id
        ");
        $stmt->execute([
            'user_id' => $user['id'],
            'id' => $orderId
        ]);

        // Historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, :ancien_statut, 'recue_iut', :commentaire, :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'ancien_statut' => $order['statut'],
            'commentaire' => $input['commentaire'] ?? 'Colis réceptionné par le CRIT',
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande marquée comme reçue'
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// MARQUER COMMANDE COMME LIVRÉE (CRIT)
// ================================================================
function handleMarkDelivered($pdo, $user) {
    checkRole($user, ['crit', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Vérifier que la commande existe
    $stmt = $pdo->prepare("SELECT * FROM commandes WHERE id = :id");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if ($order['statut'] !== 'recue_iut') {
        jsonResponse(['success' => false, 'error' => 'Seules les commandes reçues peuvent être marquées comme livrées'], 400);
    }

    try {
        $pdo->beginTransaction();

        // Mettre à jour le statut et la date de livraison
        $stmt = $pdo->prepare("
            UPDATE commandes
            SET statut = 'livree',
                date_livraison = CURDATE(),
                livre_par = :user_id
            WHERE id = :id
        ");
        $stmt->execute([
            'user_id' => $user['id'],
            'id' => $orderId
        ]);

        // Historique
        $stmt = $pdo->prepare("
            INSERT INTO historique_commandes (
                commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur
            ) VALUES (
                :commande_id, :user_id, 'recue_iut', 'livree', :commentaire, :ip
            )
        ");
        $stmt->execute([
            'commande_id' => $orderId,
            'user_id' => $user['id'],
            'commentaire' => $input['commentaire'] ?? 'Colis livré au destinataire',
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null
        ]);

        $pdo->commit();

        jsonResponse([
            'success' => true,
            'message' => 'Commande marquée comme livrée'
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Erreur: ' . $e->getMessage()], 500);
    }
}

// ================================================================
// STATISTIQUES
// ================================================================
function handleStats($pdo, $user) {
    $role = $user['role'];
    $userId = $user['id'];

    $where = "WHERE 1=1";
    $params = [];

    if ($role === 'agent') {
        $where .= " AND demandeur_id = :user_id";
        $params['user_id'] = $userId;
    }

    // Stats par statut
    $sql = "
        SELECT statut, COUNT(*) as count, SUM(montant_ttc) as total_ttc
        FROM commandes
        $where
        GROUP BY statut
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $statsByStatut = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Total commandes
    $sql = "SELECT COUNT(*) as total FROM commandes $where";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $total = $stmt->fetchColumn();

    // Commandes urgentes
    $sql = "SELECT COUNT(*) as urgent FROM commandes $where AND urgent = 1";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $urgent = $stmt->fetchColumn();

    // Montant total
    $sql = "SELECT SUM(montant_ttc) as total_montant FROM commandes $where";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $totalMontant = $stmt->fetchColumn();

    // Commandes en retard
    $sql = "
        SELECT COUNT(*) as retard
        FROM commandes
        $where
        AND statut NOT IN ('livree', 'payee', 'refusee')
        AND date_livraison_estimee < CURDATE()
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $retard = $stmt->fetchColumn();

    jsonResponse([
        'success' => true,
        'stats' => [
            'total' => (int)$total,
            'urgent' => (int)$urgent,
            'retard' => (int)$retard,
            'total_montant' => (float)$totalMontant,
            'by_statut' => $statsByStatut
        ]
    ]);
}

// ================================================================
// ROUTER PRINCIPAL
// ================================================================
try {
    $pdo = getDatabaseConnection();
    $user = checkAuth($pdo);

    $action = $_GET['action'] ?? '';

    switch ($action) {
        case 'list':
            handleListOrders($pdo, $user);
            break;

        case 'get':
            handleGetOrder($pdo, $user);
            break;

        case 'create':
            handleCreateOrder($pdo, $user);
            break;

        case 'submit':
            handleSubmitOrder($pdo, $user);
            break;

        case 'validate':
            handleValidateOrder($pdo, $user);
            break;

        case 'sign':
            handleSignOrder($pdo, $user);
            break;

        case 'delete':
            handleDeleteOrder($pdo, $user);
            break;

        case 'update':
            handleUpdateOrder($pdo, $user);
            break;

        case 'mark_received':
            handleMarkReceived($pdo, $user);
            break;

        case 'mark_delivered':
            handleMarkDelivered($pdo, $user);
            break;

        case 'stats':
            handleStats($pdo, $user);
            break;

        default:
            jsonResponse(['success' => false, 'error' => 'Action invalide'], 400);
    }

} catch (PDOException $e) {
    error_log("Erreur BDD orders.php: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur'], 500);
} catch (Exception $e) {
    error_log("Erreur orders.php: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur'], 500);
}
