<?php
/**
 * Configuration Email - SAE-Colis (EXEMPLE)
 *
 * INSTRUCTIONS :
 * 1. Copiez ce fichier et renommez-le en "email-config.php"
 * 2. Créez un compte Gmail dédié pour l'application (ex: sae.colis.iut@gmail.com)
 * 3. Activez la validation en 2 étapes sur ce compte Gmail
 * 4. Générez un "Mot de passe d'application" :
 *    - Allez sur https://myaccount.google.com/apppasswords
 *    - Sélectionnez "Autre (nom personnalisé)" et nommez-le "SAE-Colis"
 *    - Copiez le mot de passe de 16 caractères généré
 * 5. Remplissez les valeurs ci-dessous
 *
 * ALTERNATIVE : Utilisez un service SMTP comme SendGrid, Mailgun, ou le SMTP de votre université
 */

return [
    // Configuration SMTP
    'smtp' => [
        'host' => 'smtp.gmail.com',           // Serveur SMTP (Gmail par défaut)
        'port' => 587,                        // Port (587 pour TLS, 465 pour SSL)
        'encryption' => 'tls',                // 'tls' ou 'ssl'
        'auth' => true,                       // Authentification requise
        'username' => 'VOTRE_EMAIL@gmail.com',                     // ⚠️ VOTRE EMAIL GMAIL
        'password' => 'votre_mot_de_passe_app',                    // ⚠️ MOT DE PASSE D'APPLICATION (16 caractères)
    ],

    // Informations d'expéditeur
    'from' => [
        'email' => 'VOTRE_EMAIL@gmail.com',                        // ⚠️ MÊME EMAIL QUE username ci-dessus
        'name' => 'IUT Villetaneuse - Service Colis',
    ],

    // Email de réponse (Reply-To)
    'reply_to' => [
        'email' => 'sf.iut@univ-paris13.fr',                       // ⚠️ EMAIL du service financier
        'name' => 'Service Financier - IUT Villetaneuse',
    ],

    // Copie cachée (BCC) pour archivage (optionnel)
    'bcc' => [
        'email' => '',                                             // ⚠️ (Optionnel) Email pour recevoir une copie de tous les envois
        'name' => 'Archives SAE-Colis',
    ],

    // Options générales
    'charset' => 'UTF-8',
    'debug' => false,                         // ⚠️ Ne JAMAIS mettre à true dans une API (corrompt le JSON)

    // Signature email
    'signature' => [
        'enabled' => true,
        'content' => '
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 13px; color: #666;">
                <strong>IUT de Villetaneuse</strong><br>
                Université Sorbonne Paris Nord<br>
                99 avenue Jean-Baptiste Clément<br>
                93430 Villetaneuse<br>
                Tél : 01 49 40 40 40<br>
                <a href="https://www.iut-villetaneuse.fr" style="color: #1E2A52;">www.iut-villetaneuse.fr</a>
            </div>
        ',
    ],
];
