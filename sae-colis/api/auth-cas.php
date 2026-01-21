<?php
/**
 * Authentification via CAS (Central Authentication Service)
 * Pour l'authentification universitaire Sorbonne Paris Nord
 *
 * IMPORTANT : Ce fichier est un modèle pour l'authentification CAS.
 * Il nécessite la bibliothèque phpCAS installée via Composer.
 *
 * Installation :
 * composer require jasig/phpcas
 */

session_start();

// Mode de développement : permet de simuler CAS sans le serveur réel
define('CAS_DEV_MODE', true);

// Configuration CAS de l'Université Sorbonne Paris Nord
define('CAS_SERVER_HOSTNAME', 'cas.univ-paris13.fr');
define('CAS_SERVER_PORT', 443);
define('CAS_SERVER_URI', '/cas');

// Inclure la connexion à la base de données
require_once __DIR__ . '/db.php';

// Vérifier si phpCAS est installé
if (!CAS_DEV_MODE && !class_exists('phpCAS')) {
    die(json_encode([
        'success' => false,
        'error' => 'Bibliothèque phpCAS non installée. Exécutez: composer require jasig/phpcas'
    ]));
}

/**
 * MODE DÉVELOPPEMENT : Simulation du CAS
 * À UTILISER UNIQUEMENT POUR LES TESTS
 */
if (CAS_DEV_MODE) {
    handleCASDevMode();
    exit;
}

/**
 * MODE PRODUCTION : Authentification CAS réelle
 */
handleCASProduction();

/**
 * Gère l'authentification en mode développement (simulation)
 */
function handleCASDevMode() {
    global $pdo;

    // Si l'utilisateur clique sur "Se connecter avec CAS"
    if (isset($_GET['login'])) {
        // Simuler la page CAS de l'université
        showCASLoginSimulation();
        exit;
    }

    // Si l'utilisateur soumet le formulaire CAS simulé
    if (isset($_POST['cas_username']) && isset($_POST['cas_password'])) {
        $username = $_POST['cas_username'];
        $password = $_POST['cas_password'];

        // Vérifier dans la base de données locale (pour le dev)
        try {
            $stmt = $pdo->prepare("
                SELECT id, email, password_hash, nom, prenom, role, departement, actif
                FROM users
                WHERE email = :email AND actif = 1
            ");
            $stmt->execute(['email' => $username]);
            $user = $stmt->fetch();

            if (!$user) {
                showCASLoginSimulation('Identifiant universitaire non reconnu.');
                exit;
            }

            // Vérifier le mot de passe
            if (!password_verify($password, $user['password_hash'])) {
                showCASLoginSimulation('Mot de passe incorrect.');
                exit;
            }

            // Authentification réussie - Créer la session
            $_SESSION['user_id'] = $user['id'];
            $_SESSION['email'] = $user['email'];
            $_SESSION['nom'] = $user['nom'];
            $_SESSION['prenom'] = $user['prenom'];
            $_SESSION['role'] = $user['role'];
            $_SESSION['departement'] = $user['departement'];
            $_SESSION['logged_in'] = true;
            $_SESSION['auth_method'] = 'CAS';

            // Mettre à jour la date de dernière connexion
            $updateStmt = $pdo->prepare("
                UPDATE users
                SET date_derniere_connexion = NOW()
                WHERE id = :id
            ");
            $updateStmt->execute(['id' => $user['id']]);

            // Rediriger vers l'application
            $redirectUrl = getDashboardUrl($user['role']);
            header('Location: ' . $redirectUrl);
            exit;

        } catch (PDOException $e) {
            error_log("Erreur CAS dev: " . $e->getMessage());
            showCASLoginSimulation('Erreur de connexion. Veuillez réessayer.');
            exit;
        }
    }

    // Page d'information sur le mode dev
    showCASDevInfo();
}

/**
 * Affiche la page de simulation CAS
 */
function showCASLoginSimulation($error = '') {
    ?>
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Authentification CAS - Université Sorbonne Paris Nord</title>
        <style>
            body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
            }
            .cas-container {
                background: white;
                padding: 40px;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.2);
                max-width: 400px;
                width: 100%;
            }
            .logo {
                text-align: center;
                margin-bottom: 30px;
            }
            .logo h1 {
                color: #1E2A52;
                font-size: 24px;
                margin: 10px 0;
            }
            .logo p {
                color: #64748b;
                font-size: 14px;
            }
            .dev-badge {
                background: #FEF3C7;
                color: #92400E;
                padding: 8px 12px;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 600;
                text-align: center;
                margin-bottom: 20px;
            }
            .form-group {
                margin-bottom: 20px;
            }
            label {
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1E2A52;
            }
            input {
                width: 100%;
                padding: 12px;
                border: 2px solid #E5E7EB;
                border-radius: 8px;
                font-size: 15px;
                transition: border 0.2s;
            }
            input:focus {
                outline: none;
                border-color: #667eea;
            }
            .btn {
                width: 100%;
                padding: 14px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 700;
                cursor: pointer;
                transition: transform 0.2s;
            }
            .btn:hover {
                transform: translateY(-2px);
            }
            .error {
                background: #FEE2E2;
                border: 1px solid #FCA5A5;
                color: #DC2626;
                padding: 12px;
                border-radius: 8px;
                margin-bottom: 20px;
                font-size: 14px;
            }
            .info {
                background: #EFF6FF;
                border: 1px solid #93C5FD;
                color: #1E40AF;
                padding: 12px;
                border-radius: 8px;
                margin-top: 20px;
                font-size: 13px;
            }
        </style>
    </head>
    <body>
        <div class="cas-container">
            <div class="logo">
                <h1>🎓 Université Sorbonne Paris Nord</h1>
                <p>Service d'authentification centralisé (CAS)</p>
            </div>

            <div class="dev-badge">
                ⚠️ MODE DÉVELOPPEMENT - Simulation CAS
            </div>

            <?php if ($error): ?>
                <div class="error">
                    ❌ <?php echo htmlspecialchars($error); ?>
                </div>
            <?php endif; ?>

            <form method="POST" action="">
                <div class="form-group">
                    <label for="cas_username">Identifiant universitaire</label>
                    <input type="email" id="cas_username" name="cas_username"
                           placeholder="prenom.nom@univ-paris13.fr" required>
                </div>

                <div class="form-group">
                    <label for="cas_password">Mot de passe</label>
                    <input type="password" id="cas_password" name="cas_password" required>
                </div>

                <button type="submit" class="btn">
                    🔐 Se connecter
                </button>
            </form>

            <div class="info">
                <strong>ℹ️ Mode développement activé</strong><br>
                Utilisez vos identifiants de test locaux pour simuler l'authentification CAS.
            </div>
        </div>
    </body>
    </html>
    <?php
}

/**
 * Affiche la page d'information sur le mode dev CAS
 */
function showCASDevInfo() {
    ?>
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Authentification CAS - Mode Développement</title>
        <style>
            body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                max-width: 800px;
                margin: 40px auto;
                padding: 20px;
                background: #f5f5f5;
            }
            .container {
                background: white;
                padding: 30px;
                border-radius: 12px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            h1 {
                color: #1E2A52;
                border-bottom: 3px solid #667eea;
                padding-bottom: 10px;
            }
            .info-box {
                background: #EFF6FF;
                border-left: 4px solid #3B82F6;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
            }
            .warning-box {
                background: #FEF3C7;
                border-left: 4px solid #F59E0B;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
            }
            .btn {
                display: inline-block;
                padding: 12px 24px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                text-decoration: none;
                border-radius: 8px;
                font-weight: 600;
                margin: 10px 10px 10px 0;
            }
            .btn:hover {
                opacity: 0.9;
            }
            code {
                background: #F3F4F6;
                padding: 2px 6px;
                border-radius: 3px;
                font-family: 'Courier New', monospace;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🔐 Authentification CAS - Mode Développement</h1>

            <div class="info-box">
                <strong>ℹ️ Authentification universitaire (CAS)</strong><br>
                Le CAS (Central Authentication Service) permet aux utilisateurs de se connecter
                avec leur compte universitaire @univ-paris13.fr.
            </div>

            <div class="warning-box">
                <strong>⚠️ Mode développement activé</strong><br>
                Actuellement, l'authentification CAS est en mode simulation pour permettre le développement
                sans connexion au serveur CAS réel de l'université.
            </div>

            <h2>Comment tester ?</h2>

            <p><strong>Option 1 : Authentification CAS simulée</strong></p>
            <a href="?login" class="btn">🎓 Se connecter via CAS (simulé)</a>
            <p style="font-size: 14px; color: #64748b;">
                Vous serez redirigé vers une page simulant le portail CAS de l'université.
            </p>

            <p><strong>Option 2 : Authentification locale classique</strong></p>
            <a href="/login.html" class="btn">🔑 Se connecter (mode local)</a>
            <p style="font-size: 14px; color: #64748b;">
                Utilisez le formulaire de connexion classique avec email/mot de passe.
            </p>

            <h2>Pour activer le CAS en production</h2>
            <ol>
                <li>Installer phpCAS : <code>composer require jasig/phpcas</code></li>
                <li>Modifier <code>api/auth-cas.php</code> : <code>define('CAS_DEV_MODE', false);</code></li>
                <li>Configurer les paramètres CAS de l'université</li>
                <li>Tester avec un compte universitaire réel</li>
            </ol>

            <h2>Comptes de test disponibles</h2>
            <p>Vous pouvez utiliser n'importe quel compte de la base de données :</p>
            <ul>
                <li><code>admin@univ-paris13.fr</code> / <code>Test@2025</code> (SuperAdmin)</li>
                <li><code>franck.butelle@univ-paris13.fr</code> / <code>Test@2025</code> (Agent)</li>
                <li><code>marie.dubois@univ-paris13.fr</code> / <code>Test@2025</code> (SF)</li>
            </ul>
        </div>
    </body>
    </html>
    <?php
}

/**
 * Gère l'authentification CAS en production
 */
function handleCASProduction() {
    // Initialiser phpCAS
    phpCAS::client(
        CAS_VERSION_2_0,
        CAS_SERVER_HOSTNAME,
        CAS_SERVER_PORT,
        CAS_SERVER_URI
    );

    // Désactiver la validation SSL en dev (ATTENTION : activer en production)
    phpCAS::setNoCasServerValidation();

    // Forcer l'authentification CAS
    phpCAS::forceAuthentication();

    // Récupérer l'utilisateur authentifié
    $casUsername = phpCAS::getUser();

    // Construire l'email universitaire
    $email = $casUsername . '@univ-paris13.fr';

    // Chercher l'utilisateur dans la base de données
    global $pdo;

    try {
        $stmt = $pdo->prepare("
            SELECT id, email, nom, prenom, role, departement, actif
            FROM users
            WHERE email = :email AND actif = 1
        ");
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch();

        if (!$user) {
            die("Erreur : Votre compte universitaire n'est pas enregistré dans l'application. Contactez un administrateur.");
        }

        // Créer la session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['email'] = $user['email'];
        $_SESSION['nom'] = $user['nom'];
        $_SESSION['prenom'] = $user['prenom'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['departement'] = $user['departement'];
        $_SESSION['logged_in'] = true;
        $_SESSION['auth_method'] = 'CAS';

        // Mettre à jour la date de dernière connexion
        $updateStmt = $pdo->prepare("
            UPDATE users
            SET date_derniere_connexion = NOW()
            WHERE id = :id
        ");
        $updateStmt->execute(['id' => $user['id']]);

        // Rediriger vers le dashboard approprié
        $redirectUrl = getDashboardUrl($user['role']);
        header('Location: ' . $redirectUrl);
        exit;

    } catch (PDOException $e) {
        error_log("Erreur CAS production: " . $e->getMessage());
        die("Erreur de connexion. Veuillez réessayer.");
    }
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
            return '/agent/index.html';
    }
}
