-- Insertion du compte Directeur
-- Email: laurent.petit@univ-paris13.fr
-- Mot de passe: Test@2025

-- Vérifier si le compte existe déjà
DELETE FROM users WHERE email = 'laurent.petit@univ-paris13.fr';

-- Insérer le compte Directeur
-- Le password_hash correspond à 'Test@2025' avec BCrypt
INSERT INTO users (nom, prenom, email, password_hash, role, departement, actif)
VALUES (
    'Petit',
    'Laurent',
    'laurent.petit@univ-paris13.fr',
    '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'directeur',
    'Direction IUT Villetaneuse',
    1
);

-- Afficher le résultat
SELECT
    id,
    nom,
    prenom,
    email,
    role,
    departement,
    'Mot de passe: Test@2025' as info
FROM users
WHERE email = 'laurent.petit@univ-paris13.fr';
