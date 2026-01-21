-- ================================================================
-- AJOUT DES TABLES MANQUANTES SANS SUPPRIMER LES USERS
-- À exécuter dans la base sae_colis existante
-- ================================================================

USE sae_colis;

-- ================================================================
-- TABLE: fournisseurs
-- ================================================================
CREATE TABLE IF NOT EXISTS fournisseurs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL,
    telephone VARCHAR(20) NULL,
    adresse TEXT NULL,
    code_postal VARCHAR(10) NULL,
    ville VARCHAR(100) NULL,
    pays VARCHAR(100) NOT NULL DEFAULT 'France',
    iban VARCHAR(34) NULL COMMENT 'IBAN pour paiements',
    bic VARCHAR(11) NULL COMMENT 'Code BIC/SWIFT',
    siret VARCHAR(14) NULL,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_nom (nom),
    INDEX idx_actif (actif)
) ENGINE=InnoDB COMMENT='Fournisseurs de l\'université';

-- ================================================================
-- TABLE: commandes
-- ================================================================
CREATE TABLE IF NOT EXISTS commandes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_commande VARCHAR(50) NOT NULL UNIQUE COMMENT 'Format: BC-2025-XXXX',
    demandeur_id INT NOT NULL,
    fournisseur_id INT NOT NULL,

    -- Informations générales
    statut ENUM(
        'brouillon',
        'en_attente_validation',
        'validee',
        'signee',
        'bc_envoye',
        'expediee',
        'recue_iut',
        'livree',
        'payee',
        'refusee'
    ) NOT NULL DEFAULT 'brouillon',
    description TEXT NULL,
    urgent BOOLEAN NOT NULL DEFAULT FALSE,

    -- Montants
    montant_ht DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    montant_tva DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    montant_ttc DECIMAL(10,2) NOT NULL DEFAULT 0.00,

    -- Dates et lieux
    date_creation DATE NOT NULL,
    date_livraison_estimee DATE NULL,
    lieu_livraison VARCHAR(255) NULL,

    -- Workflow : Validation par SF
    date_validation DATE NULL,
    valide_par INT NULL COMMENT 'FK vers users (SF)',

    -- Workflow : Signature par Directeur
    date_signature DATE NULL,
    signe_par INT NULL COMMENT 'FK vers users (Directeur)',

    -- Workflow : Envoi BC au fournisseur
    date_envoi_bc DATE NULL,
    envoye_par INT NULL COMMENT 'FK vers users (SF)',
    email_envoi VARCHAR(255) NULL COMMENT 'Email fournisseur utilisé',

    -- Workflow : Expédition
    date_expedition DATE NULL,

    -- Workflow : Réception IUT
    date_reception_iut DATE NULL,
    receptionne_par INT NULL COMMENT 'FK vers users (CRIT)',

    -- Workflow : Livraison interne
    date_livraison DATE NULL,
    livre_par INT NULL COMMENT 'FK vers users (CRIT)',

    -- Workflow : Paiement
    date_paiement DATE NULL,
    paye_par INT NULL COMMENT 'FK vers users (SF)',

    -- Refus
    commentaire_refus TEXT NULL,

    -- Clés étrangères
    FOREIGN KEY (demandeur_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE RESTRICT,
    FOREIGN KEY (valide_par) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (signe_par) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (envoye_par) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (receptionne_par) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (livre_par) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (paye_par) REFERENCES users(id) ON DELETE SET NULL,

    -- Index pour recherches rapides
    INDEX idx_numero (numero_commande),
    INDEX idx_statut (statut),
    INDEX idx_demandeur (demandeur_id),
    INDEX idx_fournisseur (fournisseur_id),
    INDEX idx_date_creation (date_creation),
    INDEX idx_urgent (urgent)
) ENGINE=InnoDB COMMENT='Bons de commande';

-- ================================================================
-- TABLE: articles
-- ================================================================
CREATE TABLE IF NOT EXISTS articles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    commande_id INT NOT NULL,
    designation VARCHAR(255) NOT NULL,
    quantite INT NOT NULL DEFAULT 1,
    prix_unitaire DECIMAL(10,2) NOT NULL,
    tva_taux DECIMAL(5,2) NOT NULL DEFAULT 20.00 COMMENT 'Taux TVA en %',
    total_ttc DECIMAL(10,2) NOT NULL,

    FOREIGN KEY (commande_id) REFERENCES commandes(id) ON DELETE CASCADE,
    INDEX idx_commande (commande_id)
) ENGINE=InnoDB COMMENT='Articles commandés';

-- ================================================================
-- TABLE: pieces_jointes
-- ================================================================
CREATE TABLE IF NOT EXISTS pieces_jointes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    commande_id INT NOT NULL,
    nom_fichier VARCHAR(255) NOT NULL,
    type_mime VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    categorie ENUM(
        'devis',
        'bon_commande',
        'bc_signe',
        'bon_livraison',
        'facture',
        'autre'
    ) NOT NULL DEFAULT 'autre',
    chemin_fichier VARCHAR(500) NOT NULL COMMENT 'Chemin relatif sur le serveur',
    taille_octets INT NOT NULL,
    date_ajout DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ajoute_par INT NOT NULL,
    description TEXT NULL,

    FOREIGN KEY (commande_id) REFERENCES commandes(id) ON DELETE CASCADE,
    FOREIGN KEY (ajoute_par) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_commande (commande_id),
    INDEX idx_categorie (categorie)
) ENGINE=InnoDB COMMENT='Fichiers joints aux commandes';

-- ================================================================
-- TABLE: historique_commandes
-- ================================================================
CREATE TABLE IF NOT EXISTS historique_commandes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    commande_id INT NOT NULL,
    user_id INT NOT NULL,
    ancien_statut ENUM(
        'brouillon',
        'en_attente_validation',
        'validee',
        'signee',
        'bc_envoye',
        'expediee',
        'recue_iut',
        'livree',
        'payee',
        'refusee'
    ) NULL,
    nouveau_statut ENUM(
        'brouillon',
        'en_attente_validation',
        'validee',
        'signee',
        'bc_envoye',
        'expediee',
        'recue_iut',
        'livree',
        'payee',
        'refusee'
    ) NOT NULL,
    commentaire TEXT NULL,
    date_action DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_utilisateur VARCHAR(45) NULL COMMENT 'IP pour traçabilité',

    FOREIGN KEY (commande_id) REFERENCES commandes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_commande (commande_id),
    INDEX idx_date (date_action)
) ENGINE=InnoDB COMMENT='Historique des actions sur les commandes';

-- ================================================================
-- INSERTION DES DONNÉES DE TEST
-- ================================================================

-- Fournisseurs
INSERT INTO fournisseurs (nom, email, telephone, adresse, code_postal, ville, iban, bic, siret) VALUES
('LDLC', 'commandes@ldlc.com', '+33 4 27 46 24 00', '2 rue des Érables', '69760', 'Limonest', 'FR7612345678901234567890123', 'BNPAFRPPXXX', '12345678900012'),
('Dell France', 'orders@dell.fr', '+33 1 55 94 71 00', '34 avenue de l\'Europe', '78140', 'Vélizy-Villacoublay', 'FR7698765432109876543210987', 'SOGEFRPPXXX', '98765432100098'),
('HP France', 'france.commandes@hp.com', '+33 1 49 78 45 00', '80 rue Camille Desmoulins', '92130', 'Issy-les-Moulineaux', 'FR7611112222333344445555666', 'CEPAFRPP751', '11122233300044'),
('Amazon Business', 'business@amazon.fr', '+33 1 74 31 00 00', '67 boulevard du Général Leclerc', '92110', 'Clichy', 'FR7655556666777788889999000', 'AGRIFRPPXXX', '55566677700088'),
('Apple France', 'business@apple.com', '+33 1 76 62 60 60', '19-21 boulevard Malesherbes', '75008', 'Paris', 'FR7677778888999900001111222', 'CMCIFRPPXXX', '77788899900011');

-- Commande de test (utilisez l'ID d'un agent existant)
-- Remplacez 6 par l'ID d'un agent de votre table users
INSERT INTO commandes (
    numero_commande, demandeur_id, fournisseur_id, statut, description,
    montant_ht, montant_tva, montant_ttc, date_creation, date_livraison_estimee,
    lieu_livraison, urgent
) VALUES (
    'BC-2025-0001',
    (SELECT id FROM users WHERE role = 'agent' LIMIT 1), -- Prend le premier agent
    1, -- LDLC
    'en_attente_validation',
    'Équipement informatique pour nouvelle salle de TP - Urgent pour début des cours',
    2041.67,
    408.33,
    2450.00,
    CURDATE(),
    DATE_ADD(CURDATE(), INTERVAL 15 DAY),
    'Bâtiment A - Salle A204',
    TRUE
);

-- Articles de la commande
INSERT INTO articles (commande_id, designation, quantite, prix_unitaire, tva_taux, total_ttc) VALUES
(1, 'PC Portable Dell XPS 15', 1, 1800.00, 20.00, 2160.00),
(1, 'Souris sans fil Logitech', 2, 45.00, 20.00, 108.00),
(1, 'Clavier mécanique', 1, 150.00, 20.00, 180.00);

-- Historique de la commande
INSERT INTO historique_commandes (commande_id, user_id, ancien_statut, nouveau_statut, commentaire, ip_utilisateur) VALUES
(1, (SELECT id FROM users WHERE role = 'agent' LIMIT 1), NULL, 'brouillon', 'Commande créée', '192.168.1.100'),
(1, (SELECT id FROM users WHERE role = 'agent' LIMIT 1), 'brouillon', 'en_attente_validation', 'Commande soumise pour validation', '192.168.1.100');

-- Afficher un résumé
SELECT 'Tables créées avec succès !' AS Message;
SELECT COUNT(*) AS 'Nombre de fournisseurs' FROM fournisseurs;
SELECT COUNT(*) AS 'Nombre de commandes' FROM commandes;
SELECT COUNT(*) AS 'Nombre d\'articles' FROM articles;
