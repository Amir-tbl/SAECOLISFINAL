-- ================================================================
-- RESET DES COMMANDES - REPARTIR À ZÉRO
-- Ce script supprime toutes les commandes de test
-- ================================================================

USE sae_colis;

-- Désactiver temporairement les contraintes de clés étrangères
SET FOREIGN_KEY_CHECKS = 0;

-- Supprimer toutes les commandes
DELETE FROM commandes;

-- Supprimer tous les articles
DELETE FROM articles;

-- Supprimer tout l'historique
DELETE FROM historique_commandes;

-- Supprimer toutes les pièces jointes
DELETE FROM pieces_jointes;

-- Réactiver les contraintes
SET FOREIGN_KEY_CHECKS = 1;

-- Réinitialiser les auto-increment pour repartir à 1
ALTER TABLE commandes AUTO_INCREMENT = 1;
ALTER TABLE articles AUTO_INCREMENT = 1;
ALTER TABLE historique_commandes AUTO_INCREMENT = 1;
ALTER TABLE pieces_jointes AUTO_INCREMENT = 1;

-- Afficher le résultat
SELECT '✅ RESET TERMINÉ - Toutes les commandes ont été supprimées' AS Message;
SELECT
    (SELECT COUNT(*) FROM commandes) as 'Commandes',
    (SELECT COUNT(*) FROM articles) as 'Articles',
    (SELECT COUNT(*) FROM historique_commandes) as 'Historique',
    (SELECT COUNT(*) FROM pieces_jointes) as 'Pièces jointes';

-- Les fournisseurs et les users restent intacts
SELECT CONCAT('Fournisseurs actifs : ', COUNT(*)) as Info FROM fournisseurs WHERE actif = 1;
SELECT CONCAT('Utilisateurs actifs : ', COUNT(*)) as Info FROM users WHERE actif = 1;
