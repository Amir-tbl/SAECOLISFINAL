# Sa c'est le resumé de la SAE AU COMPLET



# SAE-Colis

Application web de gestion des commandes et colis pour l'IUT de Villetaneuse (Université Sorbonne Paris Nord).

## Description

SAE-Colis est une application interne qui centralise le cycle complet des commandes et colis, de la demande d'achat jusqu'au paiement, avec un contrôle d'accès basé sur les rôles et une automatisation par OCR.

### Objectifs
- Centraliser la gestion des commandes
- Réduire les erreurs et les délais
- Tracer toutes les actions
- Automatiser les notifications par email

## Fonctionnalités

### Rôles utilisateurs

1. **Agent** : Crée des demandes d'envoi, suit les colis
2. **Service Financier (SF)** : Valide les commandes, envoie les bons de commande, gère les paiements
3. **Directeur** : Signe les commandes validées
4. **CRIT** : Réceptionne les colis via OCR, gère la livraison interne
5. **SuperAdmin** : Gère les utilisateurs et les logs système

### Workflow des commandes

```
Brouillon → En attente validation (SF) → Validée → En attente signature (Directeur)
→ Signée → BC envoyé au fournisseur → Expédiée → Reçue IUT (CRIT)
→ Livrée → Payée
```

### Fonctionnalités principales

- **Wizard de création de commande en 3 étapes**
- **Validation et signature électronique**
- **Envoi automatique de BC par email**
- **Relance automatique des fournisseurs**
- **Scan OCR des étiquettes de colis** (CRIT)
- **Gestion des pièces jointes** (BC, factures, bons d'achat)
- **Notifications par email** à chaque étape
- **Tableau de bord avec KPIs** pour chaque rôle
- **Historique complet** des actions

## Stack technique

- **Frontend** : HTML, CSS, JavaScript (Vanilla)
- **Backend** : PHP 8+
- **Base de données** : MariaDB
- **Email** : PHPMailer avec SMTP
- **OCR** : Tesseract.js (pour la réception CRIT)
- **Serveur** : Compatible Apache/Nginx

## Installation

### Prérequis

- PHP 8.0+
- MariaDB 10.5+
- Composer
- Serveur web (Apache/Nginx)

### Étapes d'installation

1. Cloner le repository
```bash
git clone https://github.com/votre-repo/sae-colis.git
cd sae-colis
```

2. Installer les dépendances PHP
```bash
composer install
```

3. Créer la base de données
```bash
mysql -u root -p < db/schema.sql
```

4. Configurer l'email (copier et éditer le fichier de configuration)
```bash
cp api/config/email-config.example.php api/config/email-config.php
```

5. Configurer la base de données
```bash
cp api/config/database.example.php api/config/database.php
```

6. Lancer le serveur (développement)
```bash
php -S localhost:8000 -t public
```

7. Accéder à l'application : `http://localhost:8000`

Voir [INSTALLATION.md](INSTALLATION.md) pour les détails complets.

## Structure du projet

```
sae-colis/
├── public/              # Fichiers publics (HTML, CSS, JS)
│   ├── agent/          # Interface Agent
│   ├── sf/             # Interface Service Financier
│   ├── directeur/      # Interface Directeur
│   ├── crit/           # Interface CRIT
│   ├── superadmin/     # Interface SuperAdmin
│   └── assets/         # CSS, JS, images
├── api/                # Backend PHP
│   ├── orders.php      # Gestion des commandes
│   ├── users.php       # Gestion des utilisateurs
│   ├── attachments.php # Gestion des fichiers
│   ├── send-email.php  # Envoi d'emails
│   └── config/         # Configuration
├── db/                 # Base de données
│   └── schema.sql      # Schéma SQL
├── uploads/            # Fichiers uploadés
└── vendor/             # Dépendances Composer
```

## Configuration

### Email SMTP

Éditer `api/config/email-config.php` :

```php
return [
    'smtp' => [
        'host' => 'smtp.gmail.com',
        'port' => 587,
        'auth' => true,
        'username' => 'votre-email@gmail.com',
        'password' => 'votre-mot-de-passe-app',
        'encryption' => 'tls'
    ],
    'from' => [
        'email' => 'noreply@iut-villetaneuse.fr',
        'name' => 'SAE-Colis - IUT Villetaneuse'
    ]
];
```

### Base de données

Éditer `api/config/database.php` :

```php
return [
    'host' => 'localhost',
    'dbname' => 'sae_colis',
    'username' => 'root',
    'password' => ''
];
```

## Utilisation

### Connexion

- URL : `http://localhost:8000`
- Comptes de test disponibles après installation de la base de données

### Créer une commande (Agent)

1. Aller sur "Créer une commande"
2. Remplir les informations (étape 1/3)
3. Sélectionner le fournisseur et ajouter les articles (étape 2/3)
4. Vérifier le récapitulatif et soumettre (étape 3/3)

### Valider une commande (SF)

1. Tableau de bord → "Commandes à valider"
2. Cliquer sur "Valider"
3. Uploader le bon de commande (PDF)
4. Confirmer → Envoyé au Directeur

### Signer une commande (Directeur)

1. Tableau de bord → "Commandes à signer"
2. Visualiser le BC
3. Signer électroniquement
4. Confirmer

### Envoyer le BC au fournisseur (SF)

1. Tableau de bord → "BC signés"
2. Voir les documents
3. "Envoyer au fournisseur" → Email automatique

## Sécurité

- Authentification par session PHP
- Protection CSRF
- Validation des fichiers (type, taille)
- Permissions basées sur les rôles
- Requêtes SQL préparées (PDO)
- Protection XSS

## Contribuer

Ce projet est un SAE (Situation d'Apprentissage et d'Évaluation) pour les étudiants de BUT Informatique à l'IUT de Villetaneuse.

## Licence

Projet académique - Université Sorbonne Paris Nord

## Auteurs

Projet réalisé dans le cadre du BUT Informatique - IUT de Villetaneuse

## Support

Pour toute question, contacter l'équipe pédagogique de l'IUT de Villetaneuse.
