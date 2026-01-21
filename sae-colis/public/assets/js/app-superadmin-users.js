/**
 * Gestion des utilisateurs - Interface SuperAdmin
 * Permet de créer, modifier, activer/désactiver des utilisateurs et gérer leurs rôles
 */

// État global
let allUsers = [];
let currentEditingUserId = null;

// Éléments DOM
const tableBody = document.getElementById('tableBody');
const searchInput = document.getElementById('searchInput');
const filterRole = document.getElementById('filterRole');
const filterStatut = document.getElementById('filterStatut');
const btnResetFilters = document.getElementById('btnResetFilters');
const btnCreerUtilisateur = document.getElementById('btnCreerUtilisateur');
const modalUtilisateur = document.getElementById('modalUtilisateur');
const modalUtilisateurTitle = document.getElementById('modalUtilisateurTitle');
const btnCloseModalUtilisateur = document.getElementById('btnCloseModalUtilisateur');
const btnAnnulerUtilisateur = document.getElementById('btnAnnulerUtilisateur');
const btnSauvegarderUtilisateur = document.getElementById('btnSauvegarderUtilisateur');
const formUtilisateur = document.getElementById('formUtilisateur');

// Inputs du formulaire
const inputNom = document.getElementById('inputNom');
const inputPrenom = document.getElementById('inputPrenom');
const inputEmail = document.getElementById('inputEmail');
const inputRole = document.getElementById('inputRole');
const inputDepartement = document.getElementById('inputDepartement');
const inputPassword = document.getElementById('inputPassword');
const inputActif = document.getElementById('inputActif');

// KPIs
const kpiTotal = document.getElementById('kpiTotal');
const kpiActifs = document.getElementById('kpiActifs');
const kpiInactifs = document.getElementById('kpiInactifs');
const kpiNouveaux = document.getElementById('kpiNouveaux');

// Initialisation au chargement de la page
function ready(fn) {
  if (document.readyState !== 'loading') fn();
  else document.addEventListener('DOMContentLoaded', fn);
}

ready(async function() {
  // Vérifier l'authentification SuperAdmin
  await checkSuperAdminAuth();

  // Charger les utilisateurs
  await loadUsers();

  // Charger les stats
  await loadStats();

  // Event listeners
  searchInput.addEventListener('input', applyFilters);
  filterRole.addEventListener('change', applyFilters);
  filterStatut.addEventListener('change', applyFilters);
  btnResetFilters.addEventListener('click', resetFilters);
  btnCreerUtilisateur.addEventListener('click', openCreateModal);
  btnCloseModalUtilisateur.addEventListener('click', closeModal);
  btnAnnulerUtilisateur.addEventListener('click', closeModal);
  btnSauvegarderUtilisateur.addEventListener('click', handleSaveUser);

  // Fermer la modal en cliquant sur l'overlay
  modalUtilisateur.querySelector('.modal-overlay').addEventListener('click', closeModal);
});

/**
 * Vérifie que l'utilisateur est SuperAdmin
 */
async function checkSuperAdminAuth() {
  try {
    const response = await fetch('/sae-colis/api/auth.php?action=check');
    const data = await response.json();

    if (!data.logged_in) {
      window.location.href = '/login.html';
      return;
    }

    if (data.user.role !== 'superadmin') {
      alert('Accès non autorisé. Cette page est réservée aux SuperAdmin.');
      window.location.href = '/agent/index.html';
      return;
    }

    // Afficher le nom de l'admin dans la topbar
    document.querySelector('.title').textContent = `GESTION DES UTILISATEURS - ${data.user.prenom} ${data.user.nom}`;

  } catch (error) {
    console.error('Erreur vérification auth:', error);
    window.location.href = '/login.html';
  }
}

/**
 * Charge tous les utilisateurs depuis l'API
 */
async function loadUsers() {
  try {
    showLoading();

    const response = await fetch('/sae-colis/api/users.php?action=list');
    const data = await response.json();

    if (data.success) {
      allUsers = data.users;
      renderUsers(allUsers);
    } else {
      showError('Erreur lors du chargement des utilisateurs: ' + data.error);
    }
  } catch (error) {
    console.error('Erreur chargement utilisateurs:', error);
    showError('Impossible de charger les utilisateurs. Vérifiez que le serveur est démarré.');
  }
}

/**
 * Charge les statistiques
 */
async function loadStats() {
  try {
    const response = await fetch('/sae-colis/api/users.php?action=stats');
    const data = await response.json();

    if (data.success) {
      const stats = data.stats;
      kpiTotal.textContent = stats.total;
      kpiActifs.textContent = stats.actifs;
      kpiInactifs.textContent = stats.inactifs;

      // Calculer les nouveaux ce mois (utilisateurs créés dans les 30 derniers jours)
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const nouveaux = allUsers.filter(u => {
        const dateCreation = new Date(u.date_creation);
        return dateCreation >= thirtyDaysAgo;
      }).length;
      kpiNouveaux.textContent = nouveaux;
    }
  } catch (error) {
    console.error('Erreur chargement stats:', error);
  }
}

/**
 * Affiche les utilisateurs dans le tableau
 */
function renderUsers(users) {
  if (users.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: #64748b;">
          Aucun utilisateur trouvé
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = users.map(user => {
    const roleLabel = getRoleLabel(user.role);
    const roleBadgeClass = getRoleBadgeClass(user.role);
    const statutBadge = user.actif
      ? '<span class="badge b-green">Actif</span>'
      : '<span class="badge b-red">Inactif</span>';
    const lastLogin = user.derniere_connexion
      ? formatDate(user.derniere_connexion)
      : 'Jamais';
    const rowStyle = user.actif ? '' : ' style="background: #fef2f2;"';
    const toggleIcon = user.actif ? '🔒' : '🔓';
    const toggleTitle = user.actif ? 'Désactiver' : 'Activer';

    return `
      <tr${rowStyle} data-user-id="${user.id}">
        <td><strong>${user.prenom} ${user.nom}</strong></td>
        <td>${user.email}</td>
        <td><span class="badge ${roleBadgeClass}">${roleLabel}</span></td>
        <td>${user.departement || '-'}</td>
        <td>${statutBadge}</td>
        <td>${lastLogin}</td>
        <td style="text-align:right; padding-right:16px">
          <div style="display: flex; gap: 8px; justify-content: flex-end;">
            <button class="btn btn-sm btn-ghost" onclick="modifierUtilisateur(${user.id})" title="Modifier">✏️</button>
            <button class="btn btn-sm btn-ghost" onclick="toggleUtilisateur(${user.id})" title="${toggleTitle}">${toggleIcon}</button>
            <button class="btn btn-sm btn-ghost" onclick="resetPassword(${user.id})" title="Réinitialiser mot de passe">🔑</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Applique les filtres de recherche
 */
function applyFilters() {
  const searchTerm = searchInput.value.toLowerCase().trim();
  const roleFilter = filterRole.value;
  const statutFilter = filterStatut.value;

  const filtered = allUsers.filter(user => {
    // Filtre texte
    const matchSearch = !searchTerm ||
      user.nom.toLowerCase().includes(searchTerm) ||
      user.prenom.toLowerCase().includes(searchTerm) ||
      user.email.toLowerCase().includes(searchTerm) ||
      (user.departement && user.departement.toLowerCase().includes(searchTerm));

    // Filtre rôle
    const matchRole = !roleFilter || user.role === roleFilter;

    // Filtre statut
    let matchStatut = true;
    if (statutFilter === 'actif') {
      matchStatut = user.actif === 1;
    } else if (statutFilter === 'inactif') {
      matchStatut = user.actif === 0;
    }

    return matchSearch && matchRole && matchStatut;
  });

  renderUsers(filtered);
}

/**
 * Réinitialise les filtres
 */
function resetFilters() {
  searchInput.value = '';
  filterRole.value = '';
  filterStatut.value = '';
  renderUsers(allUsers);
}

/**
 * Ouvre la modal pour créer un utilisateur
 */
function openCreateModal() {
  currentEditingUserId = null;
  modalUtilisateurTitle.textContent = 'Créer un utilisateur';
  formUtilisateur.reset();
  inputActif.checked = true;

  // Rendre le mot de passe obligatoire pour la création
  inputPassword.required = true;
  inputPassword.parentElement.querySelector('label').innerHTML = 'Mot de passe temporaire *';

  modalUtilisateur.removeAttribute('hidden');
}

/**
 * Ouvre la modal pour modifier un utilisateur
 */
function modifierUtilisateur(userId) {
  currentEditingUserId = userId;
  const user = allUsers.find(u => u.id === userId);

  if (!user) {
    alert('Utilisateur introuvable');
    return;
  }

  modalUtilisateurTitle.textContent = `Modifier l'utilisateur - ${user.prenom} ${user.nom}`;

  inputNom.value = user.nom;
  inputPrenom.value = user.prenom;
  inputEmail.value = user.email;
  inputRole.value = user.role;
  inputDepartement.value = user.departement || '';
  inputPassword.value = '';
  inputActif.checked = user.actif === 1;

  // Rendre le mot de passe optionnel pour la modification
  inputPassword.required = false;
  inputPassword.parentElement.querySelector('label').innerHTML = 'Nouveau mot de passe (laisser vide pour ne pas changer)';

  modalUtilisateur.removeAttribute('hidden');
}

/**
 * Ferme la modal
 */
function closeModal() {
  modalUtilisateur.setAttribute('hidden', '');
  formUtilisateur.reset();
  currentEditingUserId = null;
}

/**
 * Gère la sauvegarde d'un utilisateur (création ou modification)
 */
async function handleSaveUser(e) {
  e.preventDefault();

  if (!formUtilisateur.checkValidity()) {
    alert('Veuillez remplir tous les champs obligatoires');
    return;
  }

  const userData = {
    nom: inputNom.value.trim(),
    prenom: inputPrenom.value.trim(),
    email: inputEmail.value.trim(),
    role: inputRole.value,
    departement: inputDepartement.value,
    actif: inputActif.checked ? 1 : 0
  };

  // Ajouter le mot de passe si renseigné
  if (inputPassword.value) {
    userData.password = inputPassword.value;
  }

  try {
    btnSauvegarderUtilisateur.disabled = true;
    btnSauvegarderUtilisateur.textContent = '⏳ Enregistrement...';

    let response;
    if (currentEditingUserId) {
      // Modification
      userData.id = currentEditingUserId;
      response = await fetch('/sae-colis/api/users.php?action=update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
    } else {
      // Création
      response = await fetch('/sae-colis/api/users.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
    }

    const data = await response.json();

    if (data.success) {
      alert(data.message);
      closeModal();
      await loadUsers();
      await loadStats();
    } else {
      alert('Erreur: ' + data.error);
    }
  } catch (error) {
    console.error('Erreur sauvegarde utilisateur:', error);
    alert('Erreur lors de la sauvegarde. Vérifiez votre connexion.');
  } finally {
    btnSauvegarderUtilisateur.disabled = false;
    btnSauvegarderUtilisateur.textContent = '💾 Enregistrer';
  }
}

/**
 * Active/désactive un utilisateur
 */
async function toggleUtilisateur(userId) {
  const user = allUsers.find(u => u.id === userId);
  if (!user) return;

  const action = user.actif ? 'désactiver' : 'activer';
  const confirmation = confirm(`Voulez-vous vraiment ${action} l'utilisateur ${user.prenom} ${user.nom} ?`);

  if (!confirmation) return;

  try {
    const response = await fetch('/sae-colis/api/users.php?action=toggle-active', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId })
    });

    const data = await response.json();

    if (data.success) {
      alert(data.message);
      await loadUsers();
      await loadStats();
    } else {
      alert('Erreur: ' + data.error);
    }
  } catch (error) {
    console.error('Erreur toggle utilisateur:', error);
    alert('Erreur lors de la modification du statut.');
  }
}

/**
 * Réinitialise le mot de passe d'un utilisateur
 */
async function resetPassword(userId) {
  const user = allUsers.find(u => u.id === userId);
  if (!user) return;

  const newPassword = prompt(
    `Réinitialiser le mot de passe de ${user.prenom} ${user.nom}\n\n` +
    `Entrez le nouveau mot de passe (min. 8 caractères):`
  );

  if (!newPassword) return;

  if (newPassword.length < 8) {
    alert('Le mot de passe doit contenir au moins 8 caractères');
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/users.php?action=reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: userId,
        password: newPassword
      })
    });

    const data = await response.json();

    if (data.success) {
      alert(`Mot de passe réinitialisé avec succès pour ${user.prenom} ${user.nom}\n\nNouveau mot de passe: ${newPassword}\n\nVeuillez le communiquer à l'utilisateur de manière sécurisée.`);
    } else {
      alert('Erreur: ' + data.error);
    }
  } catch (error) {
    console.error('Erreur reset password:', error);
    alert('Erreur lors de la réinitialisation du mot de passe.');
  }
}

/**
 * Utilitaires
 */
function getRoleLabel(role) {
  const labels = {
    agent: 'Agent',
    sf: 'Service Financier',
    directeur: 'Directeur',
    crit: 'Service Postal (CRIT)',
    superadmin: 'SuperAdmin'
  };
  return labels[role] || role;
}

function getRoleBadgeClass(role) {
  const classes = {
    agent: 'b-blue',        // Bleu
    sf: 'b-green',          // Vert
    directeur: 'b-purple',  // Violet
    crit: 'b-yellow',       // Jaune
    superadmin: 'b-red'     // Rouge
  };
  return classes[role] || '';
}

function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

function showLoading() {
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align: center; padding: 40px;">
        <div style="font-size: 24px;">⏳</div>
        <div style="margin-top: 8px; color: #64748b;">Chargement des utilisateurs...</div>
      </td>
    </tr>
  `;
}

function showError(message) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align: center; padding: 40px;">
        <div style="font-size: 24px;">❌</div>
        <div style="margin-top: 8px; color: #E5484D;">${message}</div>
      </td>
    </tr>
  `;
}

// Rendre les fonctions accessibles globalement pour les onclick
window.modifierUtilisateur = modifierUtilisateur;
window.toggleUtilisateur = toggleUtilisateur;
window.resetPassword = resetPassword;

console.log('✅ Gestionnaire d\'utilisateurs SuperAdmin initialisé');
