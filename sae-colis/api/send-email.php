<?php
/**
 * API Envoi d'Email - SAE-Colis
 * Envoi du BC signé au fournisseur
 */

// Désactiver l'affichage des erreurs (elles seront loggées)
ini_set('display_errors', '0');
error_reporting(E_ALL);

// Capturer tous les outputs pour éviter les warnings qui corrompent le JSON
ob_start();

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Gestion preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/test-mode.php';

// PHPMailer
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

// Autoload PHPMailer
if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
    require_once __DIR__ . '/../vendor/autoload.php';
} else {
    // Fallback : chargement manuel
    require_once __DIR__ . '/../vendor/phpmailer/phpmailer/src/Exception.php';
    require_once __DIR__ . '/../vendor/phpmailer/phpmailer/src/PHPMailer.php';
    require_once __DIR__ . '/../vendor/phpmailer/phpmailer/src/SMTP.php';
}

// Activer le mode test si configuré
initTestSession();
showTestModeWarning();

// Fonction helper pour réponses JSON
function jsonResponse($data, $statusCode = 200) {
    // Nettoyer TOUS les output buffers (il peut y en avoir plusieurs niveaux)
    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Vérifier authentification
function checkAuth($pdo) {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['success' => false, 'error' => 'Non authentifié'], 401);
    }

    $stmt = $pdo->prepare("SELECT id, role, actif, email, nom, prenom FROM users WHERE id = :id");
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
// ENVOYER BC AU FOURNISSEUR
// ================================================================
function sendBCToSupplier($pdo, $user) {
    checkRole($user, ['agent', 'sf', 'directeur', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['order_id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Récupérer les détails de la commande
    $stmt = $pdo->prepare("
        SELECT
            c.*,
            d.nom AS demandeur_nom,
            d.prenom AS demandeur_prenom,
            d.email AS demandeur_email,
            f.nom AS fournisseur_nom,
            f.email AS fournisseur_email,
            f.telephone AS fournisseur_telephone
        FROM commandes c
        LEFT JOIN users d ON c.demandeur_id = d.id
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        WHERE c.id = :id
    ");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if (empty($order['fournisseur_email'])) {
        jsonResponse(['success' => false, 'error' => 'Email du fournisseur non renseigné'], 400);
    }

    // Vérifier que la commande est signée
    if ($order['statut'] !== 'signee') {
        jsonResponse(['success' => false, 'error' => 'La commande doit être signée avant d\'être envoyée'], 400);
    }

    // Récupérer le BC signé
    $stmt = $pdo->prepare("
        SELECT * FROM pieces_jointes
        WHERE commande_id = :order_id AND categorie = 'bc_signe'
        ORDER BY date_ajout DESC
        LIMIT 1
    ");
    $stmt->execute(['order_id' => $orderId]);
    $bcSigne = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$bcSigne) {
        jsonResponse(['success' => false, 'error' => 'BC signé introuvable'], 404);
    }

    $bcPath = __DIR__ . '/../uploads/' . $bcSigne['chemin_fichier'];
    if (!file_exists($bcPath)) {
        jsonResponse(['success' => false, 'error' => 'Fichier BC introuvable'], 404);
    }

    // Charger la configuration email
    $emailConfig = require __DIR__ . '/config/email-config.php';

    // Créer une instance PHPMailer
    $mail = new PHPMailer(true);

    try {
        // Configuration SMTP
        $mail->isSMTP();
        $mail->Host       = $emailConfig['smtp']['host'];
        $mail->SMTPAuth   = $emailConfig['smtp']['auth'];
        $mail->Username   = $emailConfig['smtp']['username'];
        $mail->Password   = $emailConfig['smtp']['password'];
        $mail->SMTPSecure = $emailConfig['smtp']['encryption'];
        $mail->Port       = $emailConfig['smtp']['port'];
        $mail->CharSet    = $emailConfig['charset'];

        // Debug (désactivé en production)
        // Note: Le debug est désactivé car il génère des outputs qui corrompent le JSON
        $mail->SMTPDebug = 0; // Toujours désactivé pour les réponses API

        // Si vous avez besoin de déboguer, vérifiez les logs PHP au lieu d'afficher

        // Expéditeur
        $mail->setFrom(
            $emailConfig['from']['email'],
            $emailConfig['from']['name']
        );

        // Destinataire principal (fournisseur)
        $mail->addAddress($order['fournisseur_email'], $order['fournisseur_nom']);

        // Reply-To (email du demandeur)
        $mail->addReplyTo(
            $order['demandeur_email'],
            "{$order['demandeur_nom']} {$order['demandeur_prenom']}"
        );

        // BCC pour archivage (optionnel)
        if (!empty($emailConfig['bcc']['email'])) {
            $mail->addBCC(
                $emailConfig['bcc']['email'],
                $emailConfig['bcc']['name']
            );
        }

        // Pièce jointe (BC signé)
        $mail->addAttachment($bcPath, $bcSigne['nom_fichier']);

        // Contenu de l'email
        $mail->isHTML(true);
        $mail->Subject = "Bon de Commande #{$order['numero_commande']} - Université Sorbonne Paris Nord";

        $message = "
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .header { background: #1E2A52; color: white; padding: 20px; text-align: center; }
                    .content { padding: 20px; }
                    .footer { background: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; margin-top: 20px; }
                    .info-box { background: #f0f9ff; border-left: 4px solid #0369a1; padding: 15px; margin: 15px 0; }
                </style>
            </head>
            <body>
                <div class='header'>
                    <h2>Bon de Commande - IUT de Villetaneuse</h2>
                </div>
                <div class='content'>
                    <p>Bonjour,</p>

                    <p>Veuillez trouver ci-joint le bon de commande signé <strong>#{$order['numero_commande']}</strong> de l'Université Sorbonne Paris Nord - IUT de Villetaneuse.</p>

                    <div class='info-box'>
                        <strong>Détails de la commande :</strong><br>
                        <strong>N° BC :</strong> {$order['numero_commande']}<br>
                        <strong>Montant TTC :</strong> " . number_format($order['montant_ttc'], 2, ',', ' ') . " €<br>
                        <strong>Date :</strong> " . date('d/m/Y') . "
                    </div>

                    <p><strong>Demandeur :</strong><br>
                    {$order['demandeur_nom']} {$order['demandeur_prenom']}<br>
                    Email : {$order['demandeur_email']}</p>

                    " . ($order['lieu_livraison'] ? "<p><strong>Lieu de livraison :</strong> {$order['lieu_livraison']}</p>" : "") . "

                    <p>Merci de nous confirmer la réception de ce bon de commande et de nous communiquer un délai de livraison.</p>

                    <p>Cordialement,<br>
                    <strong>Service Financier</strong><br>
                    IUT de Villetaneuse<br>
                    Université Sorbonne Paris Nord</p>
                </div>
                " . ($emailConfig['signature']['enabled'] ? $emailConfig['signature']['content'] : "") . "
                <div class='footer'>
                    Cet email a été généré automatiquement par le système SAE-Colis.<br>
                    IUT de Villetaneuse - 99 avenue Jean-Baptiste Clément, 93430 Villetaneuse
                </div>
            </body>
            </html>
        ";

        $mail->Body = $message;

        // Version texte brut (fallback)
        $mail->AltBody = "Bon de Commande #{$order['numero_commande']}\n\n" .
                         "Montant TTC : " . number_format($order['montant_ttc'], 2, ',', ' ') . " €\n" .
                         "Demandeur : {$order['demandeur_nom']} {$order['demandeur_prenom']}\n\n" .
                         "Veuillez consulter la pièce jointe pour plus de détails.";

        // Envoyer l'email
        $mail->send();

    } catch (Exception $e) {
        error_log("Erreur PHPMailer : " . $mail->ErrorInfo);
        jsonResponse([
            'success' => false,
            'error' => 'Erreur lors de l\'envoi de l\'email : ' . $mail->ErrorInfo
        ], 500);
    }

    // Mettre à jour le statut de la commande
    $stmt = $pdo->prepare("UPDATE commandes SET statut = 'bc_envoye', date_envoi_bc = NOW() WHERE id = :id");
    $stmt->execute(['id' => $orderId]);

    // Enregistrer dans l'historique
    $stmt = $pdo->prepare("
        INSERT INTO historique_commandes (commande_id, ancien_statut, nouveau_statut, utilisateur_id, commentaire)
        VALUES (:commande_id, :ancien_statut, :nouveau_statut, :utilisateur_id, :commentaire)
    ");
    $stmt->execute([
        'commande_id' => $orderId,
        'ancien_statut' => 'signee',
        'nouveau_statut' => 'bc_envoye',
        'utilisateur_id' => $user['id'],
        'commentaire' => "BC envoyé au fournisseur ({$order['fournisseur_email']})"
    ]);

    jsonResponse([
        'success' => true,
        'message' => "BC envoyé avec succès à {$order['fournisseur_nom']}",
        'email' => $order['fournisseur_email']
    ]);
}

// ================================================================
// RELANCER LE FOURNISSEUR
// ================================================================
function relancerFournisseur($pdo, $user) {
    try {
        checkRole($user, ['agent', 'sf', 'directeur', 'superadmin']);

        $input = json_decode(file_get_contents('php://input'), true);
        $orderId = intval($input['order_id'] ?? 0);

        if (!$orderId) {
            jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
        }

    // Récupérer les détails de la commande
    $stmt = $pdo->prepare("
        SELECT
            c.*,
            d.nom AS demandeur_nom,
            d.prenom AS demandeur_prenom,
            d.email AS demandeur_email,
            f.nom AS fournisseur_nom,
            f.email AS fournisseur_email,
            f.telephone AS fournisseur_telephone
        FROM commandes c
        LEFT JOIN users d ON c.demandeur_id = d.id
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        WHERE c.id = :id
    ");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if (empty($order['fournisseur_email'])) {
        jsonResponse(['success' => false, 'error' => 'Email du fournisseur non renseigné'], 400);
    }

    // Vérifier que la commande est dans un statut permettant la relance
    // On peut relancer dès que le BC est signé
    $statutsRelancables = ['signee', 'bc_envoye', 'expediee'];
    if (!in_array($order['statut'], $statutsRelancables)) {
        jsonResponse(['success' => false, 'error' => 'La commande doit être signée avant de pouvoir être relancée'], 400);
    }

    // Récupérer le BC signé
    $stmt = $pdo->prepare("
        SELECT * FROM pieces_jointes
        WHERE commande_id = :order_id AND categorie = 'bc_signe'
        ORDER BY date_ajout DESC
        LIMIT 1
    ");
    $stmt->execute(['order_id' => $orderId]);
    $bcSigne = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$bcSigne) {
        jsonResponse(['success' => false, 'error' => 'BC signé introuvable'], 404);
    }

    $bcPath = __DIR__ . '/../uploads/' . $bcSigne['chemin_fichier'];
    if (!file_exists($bcPath)) {
        jsonResponse(['success' => false, 'error' => 'Fichier BC introuvable'], 404);
    }

    // Calculer le nombre de jours depuis l'envoi du BC
    $joursDepuisEnvoi = 0;
    if (!empty($order['date_envoi_bc'])) {
        try {
            $dateEnvoi = new DateTime($order['date_envoi_bc']);
            $aujourdhui = new DateTime();
            $joursDepuisEnvoi = $aujourdhui->diff($dateEnvoi)->days;
        } catch (Exception $e) {
            error_log("Erreur calcul jours depuis envoi BC: " . $e->getMessage());
            $joursDepuisEnvoi = 0;
        }
    }

    // Charger la configuration email
    $emailConfig = require __DIR__ . '/config/email-config.php';

    // Créer une instance PHPMailer
    $mail = new PHPMailer(true);

    try {
        // Configuration SMTP
        $mail->isSMTP();
        $mail->Host       = $emailConfig['smtp']['host'];
        $mail->SMTPAuth   = $emailConfig['smtp']['auth'];
        $mail->Username   = $emailConfig['smtp']['username'];
        $mail->Password   = $emailConfig['smtp']['password'];
        $mail->SMTPSecure = $emailConfig['smtp']['encryption'];
        $mail->Port       = $emailConfig['smtp']['port'];
        $mail->CharSet    = $emailConfig['charset'];

        // Debug (désactivé)
        $mail->SMTPDebug = 0;

        // Expéditeur
        $mail->setFrom(
            $emailConfig['from']['email'],
            $emailConfig['from']['name']
        );

        // Destinataire principal (fournisseur)
        $mail->addAddress($order['fournisseur_email'], $order['fournisseur_nom']);

        // Reply-To (email du demandeur)
        $mail->addReplyTo(
            $order['demandeur_email'],
            "{$order['demandeur_nom']} {$order['demandeur_prenom']}"
        );

        // BCC pour archivage (optionnel)
        if (!empty($emailConfig['bcc']['email'])) {
            $mail->addBCC(
                $emailConfig['bcc']['email'],
                $emailConfig['bcc']['name']
            );
        }

        // Pièce jointe (BC signé)
        $mail->addAttachment($bcPath, $bcSigne['nom_fichier']);

        // Adapter le message selon si le BC a déjà été envoyé ou non
        $bcDejaEnvoye = in_array($order['statut'], ['bc_envoye', 'expediee']);
        $messageIntro = $bcDejaEnvoye
            ? "Nous vous avions transmis le bon de commande <strong>#{$order['numero_commande']}</strong>" . ($joursDepuisEnvoi > 0 ? " il y a <strong>$joursDepuisEnvoi jour(s)</strong>" : "") . "."
            : "Nous vous transmettons ci-joint le bon de commande <strong>#{$order['numero_commande']}</strong>.";

        $messagePJ = $bcDejaEnvoye
            ? "Vous trouverez de nouveau le bon de commande en pièce jointe."
            : "Veuillez trouver le bon de commande en pièce jointe.";

        // Contenu de l'email de relance
        $mail->isHTML(true);
        $mail->Subject = ($bcDejaEnvoye ? "⏰ Relance - " : "") . "Bon de Commande #{$order['numero_commande']} - IUT Villetaneuse";

        $message = "
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .header { background: #f59e0b; color: white; padding: 20px; text-align: center; }
                    .content { padding: 20px; }
                    .footer { background: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; margin-top: 20px; }
                    .info-box { background: #fff7ed; border-left: 4px solid #f59e0b; padding: 15px; margin: 15px 0; }
                    .highlight { background: #fef3c7; padding: 12px; border-radius: 8px; margin: 15px 0; }
                </style>
            </head>
            <body>
                <div class='header'>
                    <h2>" . ($bcDejaEnvoye ? "⏰ Relance - " : "📄 ") . "Bon de Commande</h2>
                </div>
                <div class='content'>
                    <p>Bonjour,</p>

                    <p>$messageIntro</p>

                    <div class='highlight'>
                        <strong>🕐 En attente de votre retour</strong><br>
                        Nous n'avons pas encore reçu de confirmation de réception ou d'information concernant cette commande.
                    </div>

                    <p>Pourriez-vous nous confirmer :</p>
                    <ul style='line-height: 1.8;'>
                        <li>✅ La réception du bon de commande</li>
                        <li>📅 Le délai de livraison estimé</li>
                        <li>📦 Le numéro de suivi (si déjà expédié)</li>
                    </ul>

                    <div class='info-box'>
                        <strong>Détails de la commande :</strong><br>
                        <strong>N° BC :</strong> {$order['numero_commande']}<br>
                        <strong>Montant TTC :</strong> " . number_format($order['montant_ttc'], 2, ',', ' ') . " €" .
                        (!empty($order['date_envoi_bc']) && $bcDejaEnvoye ? "<br><strong>Date d'envoi du BC :</strong> " . date('d/m/Y', strtotime($order['date_envoi_bc'])) : "") . "
                    </div>

                    <p><strong>Contact :</strong><br>
                    {$order['demandeur_nom']} {$order['demandeur_prenom']}<br>
                    Email : <a href='mailto:{$order['demandeur_email']}'>{$order['demandeur_email']}</a></p>

                    " . ($order['lieu_livraison'] ? "<p><strong>Lieu de livraison :</strong> {$order['lieu_livraison']}</p>" : "") . "

                    <p>$messagePJ</p>

                    <p>Nous vous remercions par avance pour votre retour rapide.</p>

                    <p>Cordialement,<br>
                    <strong>Service Financier</strong><br>
                    IUT de Villetaneuse<br>
                    Université Sorbonne Paris Nord</p>
                </div>
                " . ($emailConfig['signature']['enabled'] ? $emailConfig['signature']['content'] : "") . "
                <div class='footer'>
                    Cet email " . ($bcDejaEnvoye ? "de relance " : "") . "a été généré automatiquement par le système SAE-Colis.<br>
                    IUT de Villetaneuse - 99 avenue Jean-Baptiste Clément, 93430 Villetaneuse
                </div>
            </body>
            </html>
        ";

        $mail->Body = $message;

        // Version texte brut (fallback)
        $introText = $bcDejaEnvoye
            ? "RELANCE - Nous vous avions transmis ce BC" . ($joursDepuisEnvoi > 0 ? " il y a $joursDepuisEnvoi jour(s)" : "") . "."
            : "Nous vous transmettons ci-joint le bon de commande.";

        $mail->AltBody = "Bon de Commande #{$order['numero_commande']}\n\n" .
                         "$introText\n\n" .
                         "Montant TTC : " . number_format($order['montant_ttc'], 2, ',', ' ') . " €\n" .
                         "Merci de nous confirmer la réception et le délai de livraison.\n\n" .
                         "Contact : {$order['demandeur_nom']} {$order['demandeur_prenom']} - {$order['demandeur_email']}";

        // Envoyer l'email
        $mail->send();

    } catch (Exception $e) {
        error_log("Erreur PHPMailer (relance) : " . $mail->ErrorInfo);
        jsonResponse([
            'success' => false,
            'error' => 'Erreur lors de l\'envoi de l\'email de relance : ' . $mail->ErrorInfo
        ], 500);
    }

    // Enregistrer la relance dans l'historique (sans changer le statut)
    $commentaireHistorique = $bcDejaEnvoye
        ? "Relance envoyée au fournisseur ({$order['fournisseur_email']})" . ($joursDepuisEnvoi > 0 ? " - $joursDepuisEnvoi jour(s) depuis l'envoi du BC" : "")
        : "BC signé envoyé au fournisseur ({$order['fournisseur_email']})";

    $stmt = $pdo->prepare("
        INSERT INTO historique_commandes (commande_id, ancien_statut, nouveau_statut, utilisateur_id, commentaire)
        VALUES (:commande_id, :ancien_statut, :nouveau_statut, :utilisateur_id, :commentaire)
    ");
    $stmt->execute([
        'commande_id' => $orderId,
        'ancien_statut' => $order['statut'],
        'nouveau_statut' => $order['statut'], // Reste le même
        'utilisateur_id' => $user['id'],
        'commentaire' => $commentaireHistorique
    ]);

        jsonResponse([
            'success' => true,
            'message' => "Relance envoyée avec succès à {$order['fournisseur_nom']}",
            'email' => $order['fournisseur_email'],
            'jours_depuis_envoi' => $joursDepuisEnvoi
        ]);

    } catch (Exception $e) {
        error_log("❌ ERREUR RELANCE FOURNISSEUR: " . $e->getMessage());
        error_log("Stack trace: " . $e->getTraceAsString());

        // Nettoyer les buffers
        while (ob_get_level() > 0) {
            ob_end_clean();
        }

        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'error' => 'Erreur lors de la relance: ' . $e->getMessage(),
            'debug' => [
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => explode("\n", $e->getTraceAsString())
            ]
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

// ================================================================
// ENVOYER BON D'ACHAT AU FOURNISSEUR
// ================================================================
function sendBonAchatToSupplier($pdo, $user) {
    checkRole($user, ['sf', 'directeur', 'superadmin']);

    $input = json_decode(file_get_contents('php://input'), true);
    $orderId = intval($input['order_id'] ?? 0);

    if (!$orderId) {
        jsonResponse(['success' => false, 'error' => 'ID commande requis'], 400);
    }

    // Récupérer les détails de la commande
    $stmt = $pdo->prepare("
        SELECT
            c.*,
            d.nom AS demandeur_nom,
            d.prenom AS demandeur_prenom,
            d.email AS demandeur_email,
            f.nom AS fournisseur_nom,
            f.email AS fournisseur_email,
            f.telephone AS fournisseur_telephone
        FROM commandes c
        LEFT JOIN users d ON c.demandeur_id = d.id
        LEFT JOIN fournisseurs f ON c.fournisseur_id = f.id
        WHERE c.id = :id
    ");
    $stmt->execute(['id' => $orderId]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$order) {
        jsonResponse(['success' => false, 'error' => 'Commande introuvable'], 404);
    }

    if (empty($order['fournisseur_email'])) {
        jsonResponse(['success' => false, 'error' => 'Email du fournisseur non renseigné'], 400);
    }

    // Vérifier que la commande est livrée
    if ($order['statut'] !== 'livree') {
        jsonResponse(['success' => false, 'error' => 'La commande doit être livrée avant d\'envoyer le bon d\'achat'], 400);
    }

    // Récupérer le bon d'achat
    $stmt = $pdo->prepare("
        SELECT * FROM pieces_jointes
        WHERE commande_id = :order_id AND categorie = 'bon_achat'
        ORDER BY date_ajout DESC
        LIMIT 1
    ");
    $stmt->execute(['order_id' => $orderId]);
    $bonAchat = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$bonAchat) {
        jsonResponse(['success' => false, 'error' => 'Bon d\'achat introuvable'], 404);
    }

    $bonAchatPath = __DIR__ . '/../uploads/' . $bonAchat['chemin_fichier'];
    if (!file_exists($bonAchatPath)) {
        jsonResponse(['success' => false, 'error' => 'Fichier bon d\'achat introuvable'], 404);
    }

    // Charger la configuration email
    $emailConfig = require __DIR__ . '/config/email-config.php';

    // Créer une instance PHPMailer
    $mail = new PHPMailer(true);

    try {
        // Configuration SMTP
        $mail->isSMTP();
        $mail->Host       = $emailConfig['smtp']['host'];
        $mail->SMTPAuth   = $emailConfig['smtp']['auth'];
        $mail->Username   = $emailConfig['smtp']['username'];
        $mail->Password   = $emailConfig['smtp']['password'];
        $mail->SMTPSecure = $emailConfig['smtp']['encryption'];
        $mail->Port       = $emailConfig['smtp']['port'];
        $mail->CharSet    = $emailConfig['charset'];

        // Debug désactivé
        $mail->SMTPDebug = 0;

        // Expéditeur
        $mail->setFrom(
            $emailConfig['from']['email'],
            $emailConfig['from']['name']
        );

        // Destinataire principal (fournisseur)
        $mail->addAddress($order['fournisseur_email'], $order['fournisseur_nom']);

        // Reply-To (Service Financier)
        $mail->addReplyTo(
            $emailConfig['from']['email'],
            'Service Financier - IUT Villetaneuse'
        );

        // BCC pour archivage (optionnel)
        if (!empty($emailConfig['bcc']['email'])) {
            $mail->addBCC(
                $emailConfig['bcc']['email'],
                $emailConfig['bcc']['name']
            );
        }

        // Pièce jointe (Bon d'achat)
        $mail->addAttachment($bonAchatPath, $bonAchat['nom_fichier']);

        // Contenu de l'email
        $mail->isHTML(true);
        $mail->Subject = "Bon d'Achat #{$order['numero_commande']} - IUT Villetaneuse";

        $message = "
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .header { background: #10b981; color: white; padding: 20px; text-align: center; }
                    .content { padding: 20px; }
                    .footer { background: #f5f5f5; padding: 15px; text-align: center; font-size: 12px; color: #666; margin-top: 20px; }
                    .info-box { background: #f0fdf4; border-left: 4px solid #10b981; padding: 15px; margin: 15px 0; }
                    .highlight { background: #dcfce7; padding: 12px; border-radius: 8px; margin: 15px 0; }
                </style>
            </head>
            <body>
                <div class='header'>
                    <h2>✅ Bon d'Achat - Commande Livrée</h2>
                </div>
                <div class='content'>
                    <p>Bonjour,</p>

                    <p>Nous vous confirmons la bonne réception de la commande <strong>#{$order['numero_commande']}</strong>.</p>

                    <div class='highlight'>
                        <strong>📦 Livraison confirmée</strong><br>
                        Les articles ont été réceptionnés et sont conformes à la commande.
                    </div>

                    <p>Veuillez trouver ci-joint le <strong>bon d'achat</strong> pour cette commande.</p>

                    <div class='info-box'>
                        <strong>Détails de la commande :</strong><br>
                        <strong>N° Commande :</strong> {$order['numero_commande']}<br>
                        <strong>Montant TTC :</strong> " . number_format($order['montant_ttc'], 2, ',', ' ') . " €<br>
                        <strong>Date de livraison :</strong> " . (!empty($order['date_livraison']) ? date('d/m/Y', strtotime($order['date_livraison'])) : date('d/m/Y')) . "
                    </div>

                    <p>Ce bon d'achat confirme la réception et atteste que le paiement sera effectué conformément aux conditions convenues.</p>

                    <p>Pour toute question concernant cette commande ou le paiement, n'hésitez pas à nous contacter.</p>

                    <p>Nous vous remercions pour votre collaboration et la qualité de votre service.</p>

                    <p>Cordialement,<br>
                    <strong>Service Financier</strong><br>
                    {$user['nom']} {$user['prenom']}<br>
                    IUT de Villetaneuse<br>
                    Université Sorbonne Paris Nord</p>
                </div>
                " . ($emailConfig['signature']['enabled'] ? $emailConfig['signature']['content'] : "") . "
                <div class='footer'>
                    Cet email a été généré automatiquement par le système SAE-Colis.<br>
                    IUT de Villetaneuse - 99 avenue Jean-Baptiste Clément, 93430 Villetaneuse
                </div>
            </body>
            </html>
        ";

        $mail->Body = $message;

        // Version texte brut (fallback)
        $mail->AltBody = "Bon d'Achat - Commande #{$order['numero_commande']}\n\n" .
                         "Nous confirmons la réception de la commande.\n\n" .
                         "Montant TTC : " . number_format($order['montant_ttc'], 2, ',', ' ') . " €\n" .
                         "Date de livraison : " . (!empty($order['date_livraison']) ? date('d/m/Y', strtotime($order['date_livraison'])) : date('d/m/Y')) . "\n\n" .
                         "Veuillez consulter la pièce jointe pour le bon d'achat.\n\n" .
                         "Service Financier - IUT de Villetaneuse";

        // Envoyer l'email
        $mail->send();

    } catch (Exception $e) {
        error_log("Erreur PHPMailer (bon d'achat) : " . $mail->ErrorInfo);
        jsonResponse([
            'success' => false,
            'error' => 'Erreur lors de l\'envoi de l\'email : ' . $mail->ErrorInfo
        ], 500);
    }

    // Mettre à jour la commande avec la date d'envoi du bon d'achat
    try {
        $stmt = $pdo->prepare("
            UPDATE commandes
            SET date_envoi_bon_achat = CURDATE(),
                bon_achat_envoye_par = :user_id
            WHERE id = :id
        ");
        $stmt->execute([
            'id' => $orderId,
            'user_id' => $user['id']
        ]);
    } catch (Exception $e) {
        // Si les colonnes n'existent pas encore, on continue quand même
        error_log("Info: Colonnes date_envoi_bon_achat non disponibles (migration nécessaire): " . $e->getMessage());
    }

    // Enregistrer dans l'historique
    $stmt = $pdo->prepare("
        INSERT INTO historique_commandes (commande_id, ancien_statut, nouveau_statut, utilisateur_id, commentaire)
        VALUES (:commande_id, :ancien_statut, :nouveau_statut, :utilisateur_id, :commentaire)
    ");
    $stmt->execute([
        'commande_id' => $orderId,
        'ancien_statut' => 'livree',
        'nouveau_statut' => 'livree',
        'utilisateur_id' => $user['id'],
        'commentaire' => "Bon d'achat envoyé au fournisseur ({$order['fournisseur_email']})"
    ]);

    jsonResponse([
        'success' => true,
        'message' => "Bon d'achat envoyé avec succès à {$order['fournisseur_nom']}",
        'email' => $order['fournisseur_email']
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
        case 'send-bc':
            sendBCToSupplier($pdo, $user);
            break;

        case 'relance':
            relancerFournisseur($pdo, $user);
            break;

        case 'send-bon-achat':
            sendBonAchatToSupplier($pdo, $user);
            break;

        default:
            jsonResponse(['success' => false, 'error' => 'Action non reconnue'], 400);
    }

} catch (Exception $e) {
    error_log("Erreur API Send Email: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Erreur serveur: ' . $e->getMessage()], 500);
}
