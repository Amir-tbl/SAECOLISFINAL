# 📦 Guide d'installation - SAE-Colis

## 🎯 Objectif
Ce guide te permet d'installer **tout l'environnement de développement** pour SAE-Colis en 30 minutes.

---

## ✅ Prérequis
- Windows 10/11
- Connexion Internet
- 2 GB d'espace disque libre

---

## 📥 ÉTAPE 1 : Installation de Laragon

### 1.1 Téléchargement
1. Va sur : **https://laragon.org/download/**
2. Télécharge **Laragon Full** (version complète)
   - Fichier : `laragon-wamp.exe` (~180 MB)

### 1.2 Installation
1. **Double-clique** sur le fichier téléchargé
2. Choisis le chemin : `C:\laragon` (IMPORTANT : ne change pas ce chemin)
3. Clique sur **Next** → **Install**
4. Attends la fin de l'installation (2-3 minutes)
5. Clique sur **Finish**

### 1.3 Premier démarrage
1. **Lance Laragon** (icône sur le bureau ou dans le menu Démarrer)
2. Clique sur le gros bouton **"Démarrer Tout"** (Start All)
3. Attends que les services démarrent :
   - ✅ **Apache** : Started (en vert)
   - ✅ **MySQL** : Started (en vert)

### 1.4 Vérification
1. Ouvre ton **navigateur**
2. Va sur : **http://localhost**
3. Tu devrais voir la page d'accueil de Laragon ✅

**Si ça ne marche pas :**
- Vérifie que Skype ou autre logiciel n'utilise pas le port 80
- Clique-droit sur Laragon → **Exécuter en tant qu'administrateur**

---

## 🗄️ ÉTAPE 2 : Importer la base de données

### 2.1 Ouvrir phpMyAdmin
1. Dans Laragon, clique sur **"Database"** (icône base de données)
2. Ou va directement sur : **http://localhost/phpmyadmin**
3. Tu arrives sur l'interface phpMyAdmin

**Identifiants par défaut :**
- **Utilisateur** : `root`
- **Mot de passe** : (vide - laisse le champ vide)

### 2.2 Importer le script SQL
1. Dans phpMyAdmin, clique sur l'onglet **"SQL"** en haut
2. Ouvre le fichier **`sae-colis/db/schema.sql`** avec Notepad
3. **Copie tout le contenu** (Ctrl+A puis Ctrl+C)
4. **Colle** dans la zone de texte de phpMyAdmin (Ctrl+V)
5. Clique sur **"Exécuter"** (en bas à droite)

**Résultat attendu :**
```
✅ Base de données SAE-Colis créée avec succès !
✅ Nombre de fournisseurs : 5
✅ Nombre d'utilisateurs : 10
✅ Nombre de commandes : 1
```

### 2.3 Vérifier la base
1. Dans la barre de gauche, clique sur **"sae_colis"**
2. Tu devrais voir **6 tables** :
   - users
   - fournisseurs
   - commandes
   - articles
   - pieces_jointes
   - historique_commandes

✅ **C'est bon ! La base de données est créée !**

---

## 📁 ÉTAPE 3 : Configurer le projet dans Laragon

### 3.1 Déplacer le projet
1. Ouvre le dossier : `C:\laragon\www`
2. **Copie** ton dossier `sae-colis` dans `C:\laragon\www\`
   - Chemin final : `C:\laragon\www\sae-colis\`

### 3.2 Créer un VirtualHost (optionnel mais recommandé)
1. Dans Laragon, clique-droit → **Quick app** → **Empty**
2. Nom : `sae-colis`
3. Laragon crée automatiquement : **http://sae-colis.test**

Ou manuellement :
1. Dans Laragon, clique sur **Menu** → **Apache** → **sites-enabled**
2. Ajoute ce fichier : `sae-colis.conf`

```apache
<VirtualHost *:80>
    DocumentRoot "C:/laragon/www/sae-colis/public"
    ServerName sae-colis.test
    <Directory "C:/laragon/www/sae-colis/public">
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

3. Dans Laragon, clique sur **Menu** → **Redémarrer tout**
4. Va sur : **http://sae-colis.test**

---

## 🧪 ÉTAPE 4 : Tester l'installation

### 4.1 Créer un fichier de test PHP
Créé `C:\laragon\www\sae-colis\public\test-db.php` :

```php
<?php
// Test de connexion à la base de données
$host = 'localhost';
$db = 'sae_colis';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    echo "<h1>✅ Connexion réussie !</h1>";

    // Compter les utilisateurs
    $stmt = $pdo->query("SELECT COUNT(*) FROM users");
    $count = $stmt->fetchColumn();
    echo "<p>Nombre d'utilisateurs : <strong>$count</strong></p>";

    // Lister les utilisateurs
    $stmt = $pdo->query("SELECT nom, prenom, email, role FROM users");
    echo "<h2>Liste des utilisateurs :</h2><ul>";
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        echo "<li>{$row['prenom']} {$row['nom']} ({$row['email']}) - Rôle: {$row['role']}</li>";
    }
    echo "</ul>";

} catch(PDOException $e) {
    echo "<h1>❌ Erreur de connexion</h1>";
    echo "<p>" . $e->getMessage() . "</p>";
}
?>
```

### 4.2 Tester la connexion
1. Va sur : **http://localhost/sae-colis/public/test-db.php**
   - Ou : **http://sae-colis.test/test-db.php**

**Tu devrais voir :**
```
✅ Connexion réussie !
Nombre d'utilisateurs : 10

Liste des utilisateurs :
• Administrateur Système (admin@univ-paris13.fr) - Rôle: superadmin
• Dubois Marie (marie.dubois@univ-paris13.fr) - Rôle: sf
• ...
```

✅ **Si tu vois ça, c'est parfait ! Tout fonctionne !**

---

## 🎓 COMPTES DE TEST

Voici les comptes créés dans la base de données :

| Email | Mot de passe | Rôle |
|-------|--------------|------|
| `admin@univ-paris13.fr` | `Test@2025` | Superadmin |
| `marie.dubois@univ-paris13.fr` | `Test@2025` | Service Financier |
| `laurent.petit@univ-paris13.fr` | `Test@2025` | Directeur |
| `sophie.bernard@univ-paris13.fr` | `Test@2025` | CRIT |
| `franck.butelle@univ-paris13.fr` | `Test@2025` | Agent |
| `pierre.leblanc@univ-paris13.fr` | `Test@2025` | Agent |

**Mot de passe pour tous : `Test@2025`**

---

## 🔧 Commandes utiles Laragon

### Démarrer/Arrêter les services
- **Démarrer tout** : Bouton "Start All"
- **Arrêter tout** : Bouton "Stop All"
- **Redémarrer Apache** : Clic-droit → Apache → Reload

### Accès rapides
- **phpMyAdmin** : http://localhost/phpmyadmin
- **Dossier www** : Clic-droit → www
- **Logs Apache** : Menu → Apache → logs

### Changer la version PHP (si besoin)
1. Menu → PHP → Version → Choisir
2. Versions disponibles : 7.4, 8.0, 8.1, 8.2

---

## ❓ Dépannage

### Problème : "Port 80 déjà utilisé"
**Solution :**
1. Ferme Skype, Discord, ou autre logiciel utilisant le port 80
2. Ou dans Laragon : Menu → Préférences → Port Apache → Change en `8080`

### Problème : "Access denied for user 'root'@'localhost'"
**Solution :**
1. Ouvre phpMyAdmin
2. Va dans "Comptes d'utilisateurs"
3. Édite l'utilisateur `root`
4. Mets un mot de passe vide ou définis un mot de passe
5. Mets à jour le fichier de config PHP en conséquence

### Problème : "La page ne s'affiche pas"
**Solution :**
1. Vérifie que Apache et MySQL sont **Started** (verts) dans Laragon
2. Vérifie l'URL : `http://localhost/sae-colis/public/`
3. Vérifie que les fichiers sont bien dans `C:\laragon\www\sae-colis\`

---

## 📚 Prochaines étapes

Une fois l'installation terminée :

1. ✅ **Tester la base de données** (fait ci-dessus)
2. ⏳ **Créer les API PHP** (prochaine étape)
3. ⏳ **Configurer l'authentification CAS/LDAP**
4. ⏳ **Connecter le frontend aux API**
5. ⏳ **Pousser sur GitHub**

---

## 🆘 Besoin d'aide ?

Si tu rencontres un problème :
1. Vérifie ce guide de dépannage
2. Regarde les logs : Laragon → Menu → Apache → error.log
3. Demande de l'aide avec une capture d'écran de l'erreur

---

**Créé le :** 2025-12-05
**Auteur :** SAE-Colis Team
**Version :** 1.0
