-- ================================================================
-- Migration: Ajout des champs pour suivi envoi bon d'achat
-- Date: 2026-01-21
-- ================================================================

USE sae_colis;

-- Ajouter les champs pour le workflow bon d'achat
ALTER TABLE commandes
ADD COLUMN date_envoi_bon_achat DATE NULL COMMENT 'Date d\'envoi du bon d\'achat au fournisseur' AFTER date_paiement,
ADD COLUMN bon_achat_envoye_par INT NULL COMMENT 'FK vers users (SF qui a envoyé le bon d\'achat)' AFTER date_envoi_bon_achat,
ADD CONSTRAINT fk_bon_achat_envoye_par FOREIGN KEY (bon_achat_envoye_par) REFERENCES users(id) ON DELETE SET NULL;

-- Index pour faciliter les recherches
CREATE INDEX idx_date_envoi_bon_achat ON commandes(date_envoi_bon_achat);

-- Message de confirmation
SELECT 'Migration terminée: champs bon d\'achat ajoutés avec succès' AS resultat;
