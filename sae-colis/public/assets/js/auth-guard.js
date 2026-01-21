/**
 * Protection des pages - Vérification de l'authentification
 * À inclure en premier dans toutes les pages protégées
 */

(function() {
  'use strict';

  // Vérifier la session au chargement de la page
  async function checkAuthentication() {
    try {
      const response = await fetch('/sae-colis/api/auth.php?action=check');
      const data = await response.json();

      if (!data.logged_in) {
        // Pas connecté, rediriger vers login
        const currentPath = window.location.pathname + window.location.search;
        window.location.href = '/sae-colis/public/login.html?redirect=' + encodeURIComponent(currentPath);
        return false;
      }

      // Connecté, stocker les infos utilisateur
      if (data.user) {
        window.currentUser = data.user;
        updateUserDisplay(data.user);
      }

      return true;

    } catch (error) {
      console.error('Erreur vérification session:', error);
      // En cas d'erreur, rediriger vers login par sécurité
      window.location.href = '/sae-colis/public/login.html';
      return false;
    }
  }

  // Mettre à jour l'affichage du nom d'utilisateur
  function updateUserDisplay(user) {
    // Mettre à jour la bannière de bienvenue
    const welcomeBanner = document.querySelector('.card h2');
    if (welcomeBanner && welcomeBanner.textContent.includes('Bienvenue')) {
      welcomeBanner.textContent = `Bienvenue, ${user.prenom} ${user.nom}`;
    }

    // Mettre à jour tous les éléments avec classe .user-name
    document.querySelectorAll('.user-name').forEach(el => {
      el.textContent = `${user.prenom} ${user.nom}`;
    });

    // Mettre à jour tous les éléments avec classe .user-role
    const roleLabels = {
      'agent': 'Agent',
      'sf': 'Service Financier',
      'directeur': 'Directeur',
      'crit': 'CRIT',
      'superadmin': 'Super Admin'
    };
    document.querySelectorAll('.user-role').forEach(el => {
      el.textContent = roleLabels[user.role] || user.role;
    });
  }

  // Vérifier immédiatement au chargement
  checkAuthentication();

  // Exposer globally pour d'autres scripts
  window.authGuard = {
    checkAuth: checkAuthentication,
    currentUser: null
  };
})();
