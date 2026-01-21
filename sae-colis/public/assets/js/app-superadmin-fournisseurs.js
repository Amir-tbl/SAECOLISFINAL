/* ================================================================
   SAE-Colis - Gestion Fournisseurs SuperAdmin
   Chargement des vraies données depuis l'API
================================================================ */

console.log('📦 Chargement de app-superadmin-fournisseurs.js...');

// Variables globales
let allFournisseurs = [];

/* ========== CHARGEMENT DES FOURNISSEURS ========== */
async function loadFournisseurs() {
  console.log('🏢 Chargement des fournisseurs...');

  try {
    const response = await fetch('../../api/suppliers.php?action=list');
    const data = await response.json();
    console.log('🏢 Réponse fournisseurs:', data);

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement fournisseurs');
    }

    allFournisseurs = data.suppliers || [];
    console.log(`✅ ${allFournisseurs.length} fournisseurs chargés`);

    renderFournisseurs(allFournisseurs);
    updateStats();

  } catch (error) {
    console.error('❌ Erreur chargement fournisseurs:', error);
    const tbody = document.getElementById('tableFournisseurs');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding:40px; color:#ef4444;">
            <div style="font-size:48px; margin-bottom:12px;">❌</div>
            <div>Erreur: ${error.message}</div>
          </td>
        </tr>
      `;
    }
  }
}

/* ========== AFFICHAGE DES FOURNISSEURS ========== */
function renderFournisseurs(fournisseurs) {
  const tbody = document.getElementById('tableFournisseurs');
  if (!tbody) return;

  if (fournisseurs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:40px;">
          <div style="font-size:48px; margin-bottom:12px;">🏢</div>
          <div>Aucun fournisseur trouvé</div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = fournisseurs.map(fournisseur => {
    const statusBadge = fournisseur.actif == 1
      ? '<span class="badge b-green">✓ Actif</span>'
      : '<span class="badge b-grey">Inactif</span>';

    const nbCommandes = fournisseur.nb_commandes || 0;

    return `
      <tr>
        <td><strong>${fournisseur.nom || '—'}</strong></td>
        <td>${fournisseur.email || '—'}</td>
        <td>${fournisseur.telephone || '—'}</td>
        <td style="text-align:center;">${nbCommandes}</td>
        <td>${statusBadge}</td>
        <td style="text-align:right; padding-right:16px;">
          <div style="display: flex; gap: 8px; justify-content: flex-end;">
            <button class="btn-ghost btn-sm" onclick="voirFournisseur(${fournisseur.id})">👁️</button>
            <button class="btn-ghost btn-sm" onclick="modifierFournisseur(${fournisseur.id})">✏️</button>
            <button class="btn-ghost btn-sm" onclick="toggleFournisseur(${fournisseur.id}, ${fournisseur.actif})" style="color: ${fournisseur.actif == 1 ? '#dc2626' : '#10b981'};">
              ${fournisseur.actif == 1 ? '🔒' : '✓'}
            </button>
            <button class="btn-ghost btn-sm" onclick="supprimerFournisseur(${fournisseur.id}, '${fournisseur.nom.replace(/'/g, "\\'")}', ${nbCommandes})" style="color: #dc2626;">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  console.log(`✅ ${fournisseurs.length} fournisseurs affichés`);
}

/* ========== MISE À JOUR DES STATS ========== */
function updateStats() {
  const total = allFournisseurs.length;
  const actifs = allFournisseurs.filter(f => f.actif == 1).length;
  const inactifs = allFournisseurs.filter(f => f.actif == 0).length;

  // Calculer les nouveaux ce mois (créés ce mois-ci)
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nouveaux = allFournisseurs.filter(f => {
    if (!f.date_creation) return false;
    const dateCreation = new Date(f.date_creation);
    return dateCreation >= monthStart;
  }).length;

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiActifs = document.getElementById('kpiActifs');
  const kpiInactifs = document.getElementById('kpiInactifs');
  const kpiNouveaux = document.getElementById('kpiNouveaux');

  if (kpiTotal) kpiTotal.textContent = total;
  if (kpiActifs) kpiActifs.textContent = actifs;
  if (kpiInactifs) kpiInactifs.textContent = inactifs;
  if (kpiNouveaux) kpiNouveaux.textContent = nouveaux;

  console.log('📊 Stats fournisseurs:', { total, actifs, inactifs, nouveaux });
}

/* ========== RECHERCHE ET FILTRES ========== */
function appliquerFiltres() {
  const searchInput = document.getElementById('searchInput');
  const filterStatut = document.getElementById('filterStatut');

  const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const statutFilter = filterStatut ? filterStatut.value : '';

  console.log('🔍 Filtres appliqués:', { recherche: searchTerm, statut: statutFilter });

  let filtered = allFournisseurs;

  // Filtre par recherche
  if (searchTerm) {
    filtered = filtered.filter(fournisseur => {
      return (
        (fournisseur.nom && fournisseur.nom.toLowerCase().includes(searchTerm)) ||
        (fournisseur.email && fournisseur.email.toLowerCase().includes(searchTerm)) ||
        (fournisseur.telephone && fournisseur.telephone.toLowerCase().includes(searchTerm))
      );
    });
  }

  // Filtre par statut
  if (statutFilter === 'actif') {
    filtered = filtered.filter(f => f.actif == 1);
  } else if (statutFilter === 'inactif') {
    filtered = filtered.filter(f => f.actif == 0);
  }

  renderFournisseurs(filtered);
}

function resetFiltres() {
  const searchInput = document.getElementById('searchInput');
  const filterStatut = document.getElementById('filterStatut');

  if (searchInput) searchInput.value = '';
  if (filterStatut) filterStatut.value = '';

  renderFournisseurs(allFournisseurs);
  console.log('🔄 Filtres réinitialisés');
}

/* ========== ACTIONS FOURNISSEURS ========== */
window.voirFournisseur = async function(fournisseurId) {
  console.log('👁️ Voir fournisseur:', fournisseurId);

  try {
    const response = await fetch(`../../api/suppliers.php?action=get&id=${fournisseurId}`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement fournisseur');
    }

    const fournisseur = data.supplier;

    const modalContent = document.getElementById('modalDetailsFournisseurContent');
    if (modalContent) {
      modalContent.innerHTML = `
        <div style="display: grid; gap: 16px;">
          <div style="padding: 16px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 8px; color: white;">
            <div style="font-size: 20px; font-weight: 700; margin-bottom: 4px;">${fournisseur.nom}</div>
            <div style="opacity: 0.9;">
              ${fournisseur.actif == 1 ? '✓ Actif' : 'Inactif'}
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
            <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
              <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">EMAIL</div>
              <div style="font-weight: 600; color: #1E2A52;">${fournisseur.email || '—'}</div>
            </div>
            <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
              <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">TÉLÉPHONE</div>
              <div style="font-weight: 600; color: #1E2A52;">${fournisseur.telephone || '—'}</div>
            </div>
          </div>

          ${fournisseur.adresse ? `
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">ADRESSE</div>
            <div style="color: #1E2A52;">${fournisseur.adresse}</div>
          </div>
          ` : ''}

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px;">
            ${fournisseur.siret ? `
            <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
              <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">SIRET</div>
              <div style="font-weight: 600; color: #1E2A52;">${fournisseur.siret}</div>
            </div>
            ` : ''}
            ${fournisseur.tva_intracommunautaire ? `
            <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
              <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">N° TVA</div>
              <div style="font-weight: 600; color: #1E2A52;">${fournisseur.tva_intracommunautaire}</div>
            </div>
            ` : ''}
          </div>

          ${fournisseur.site_web ? `
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">SITE WEB</div>
            <div><a href="${fournisseur.site_web}" target="_blank" style="color: #3b82f6; text-decoration: underline;">${fournisseur.site_web}</a></div>
          </div>
          ` : ''}

          ${fournisseur.notes ? `
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">NOTES</div>
            <div style="color: #1E2A52;">${fournisseur.notes}</div>
          </div>
          ` : ''}
        </div>
      `;
    }

    const modal = document.getElementById('modalDetailsFournisseur');
    if (modal) modal.hidden = false;

  } catch (error) {
    console.error('❌ Erreur:', error);
    alert(`Erreur: ${error.message}`);
  }
};

window.modifierFournisseur = async function(fournisseurId) {
  console.log('✏️ Modifier fournisseur:', fournisseurId);

  try {
    // Charger les données du fournisseur
    const response = await fetch(`../../api/suppliers.php?action=get&id=${fournisseurId}`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement fournisseur');
    }

    const fournisseur = data.supplier;

    // Pré-remplir le formulaire
    document.getElementById('inputFournisseurId').value = fournisseur.id;
    document.getElementById('inputNom').value = fournisseur.nom || '';
    document.getElementById('inputEmail').value = fournisseur.email || '';
    document.getElementById('inputTelephone').value = fournisseur.telephone || '';
    document.getElementById('inputAdresse').value = fournisseur.adresse || '';
    document.getElementById('inputCodePostal').value = fournisseur.code_postal || '';
    document.getElementById('inputVille').value = fournisseur.ville || '';
    document.getElementById('inputPays').value = fournisseur.pays || 'France';
    document.getElementById('inputSiret').value = fournisseur.siret || '';
    document.getElementById('inputIban').value = fournisseur.iban || '';
    document.getElementById('inputBic').value = fournisseur.bic || '';
    document.getElementById('inputActif').checked = fournisseur.actif == 1;

    // Changer le titre du modal
    const modalTitle = document.getElementById('modalFournisseurTitle');
    if (modalTitle) {
      modalTitle.textContent = `Modifier ${fournisseur.nom}`;
    }

    // Ouvrir le modal
    const modal = document.getElementById('modalFournisseur');
    if (modal) modal.hidden = false;

  } catch (error) {
    console.error('❌ Erreur:', error);
    alert(`Erreur: ${error.message}`);
  }
};

window.toggleFournisseur = async function(fournisseurId, currentStatus) {
  const action = currentStatus == 1 ? 'désactiver' : 'activer';
  const confirmMsg = `Voulez-vous ${action} ce fournisseur ?\n\nLes fournisseurs inactifs ne seront plus disponibles pour de nouvelles commandes.`;

  if (!window.confirm(confirmMsg)) {
    return;
  }

  try {
    console.log(`${action} fournisseur:`, fournisseurId);

    const response = await fetch('../../api/suppliers.php?action=toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: fournisseurId })
    });

    const data = await response.json();
    console.log('Toggle response:', data);

    if (!data.success) {
      throw new Error(data.error || 'Erreur lors du changement de statut');
    }

    alert(`✅ ${data.message}`);
    loadFournisseurs();

  } catch (error) {
    console.error('❌ Erreur toggle fournisseur:', error);
    alert(`Erreur: ${error.message}`);
  }
};

window.supprimerFournisseur = async function(fournisseurId, nomFournisseur, nbCommandes) {
  console.log('🗑️ Supprimer fournisseur:', fournisseurId);

  // Vérifier s'il y a des commandes associées
  if (nbCommandes > 0) {
    alert(`⚠️ Impossible de supprimer ce fournisseur\n\nCe fournisseur a ${nbCommandes} commande(s) associée(s).\n\nVous pouvez le désactiver à la place.`);
    return;
  }

  const confirmMsg = `⚠️ ATTENTION : Cette action est irréversible !\n\nVoulez-vous vraiment supprimer le fournisseur "${nomFournisseur}" ?\n\nCette action ne peut pas être annulée.`;

  if (!window.confirm(confirmMsg)) {
    return;
  }

  try {
    const response = await fetch('../../api/suppliers.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: fournisseurId })
    });

    const data = await response.json();
    console.log('Delete response:', data);

    if (!data.success) {
      throw new Error(data.error || 'Erreur lors de la suppression');
    }

    alert(`✅ Fournisseur "${nomFournisseur}" supprimé avec succès`);
    loadFournisseurs();

  } catch (error) {
    console.error('❌ Erreur suppression fournisseur:', error);
    alert(`Erreur: ${error.message}`);
  }
};

/* ========== MODAL CRÉATION/MODIFICATION ========== */
const modalFournisseur = document.getElementById('modalFournisseur');
const btnCloseModalFournisseur = document.getElementById('btnCloseModalFournisseur');
const btnAnnulerFournisseur = document.getElementById('btnAnnulerFournisseur');
const btnSauvegarderFournisseur = document.getElementById('btnSauvegarderFournisseur');
const formFournisseur = document.getElementById('formFournisseur');

function fermerModalFournisseur() {
  if (modalFournisseur) modalFournisseur.hidden = true;

  // Réinitialiser le formulaire
  if (formFournisseur) formFournisseur.reset();
  document.getElementById('inputFournisseurId').value = '';

  // Réinitialiser le titre
  const modalTitle = document.getElementById('modalFournisseurTitle');
  if (modalTitle) modalTitle.textContent = 'Créer un fournisseur';
}

async function sauvegarderFournisseur(e) {
  e.preventDefault();

  const fournisseurId = document.getElementById('inputFournisseurId').value;
  const isUpdate = !!fournisseurId;

  // Récupérer les données du formulaire
  const fournisseurData = {
    nom: document.getElementById('inputNom').value.trim(),
    email: document.getElementById('inputEmail').value.trim(),
    telephone: document.getElementById('inputTelephone').value.trim(),
    adresse: document.getElementById('inputAdresse').value.trim(),
    code_postal: document.getElementById('inputCodePostal').value.trim(),
    ville: document.getElementById('inputVille').value.trim(),
    pays: document.getElementById('inputPays').value.trim() || 'France',
    siret: document.getElementById('inputSiret').value.trim(),
    iban: document.getElementById('inputIban').value.trim(),
    bic: document.getElementById('inputBic').value.trim(),
    actif: document.getElementById('inputActif').checked ? 1 : 0
  };

  // Validation basique
  if (!fournisseurData.nom) {
    alert('Le nom du fournisseur est requis');
    return;
  }

  if (!fournisseurData.email) {
    alert('L\'email est requis');
    return;
  }

  try {
    // Préparer la requête
    let url = '../../api/suppliers.php?action=';
    if (isUpdate) {
      url += 'update';
      fournisseurData.id = parseInt(fournisseurId);
    } else {
      url += 'create';
    }

    console.log(`${isUpdate ? 'Mise à jour' : 'Création'} fournisseur:`, fournisseurData);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fournisseurData)
    });

    const data = await response.json();
    console.log('Réponse API:', data);

    if (!data.success) {
      throw new Error(data.error || 'Erreur lors de l\'enregistrement');
    }

    alert(`✅ ${isUpdate ? 'Fournisseur modifié' : 'Fournisseur créé'} avec succès !`);
    fermerModalFournisseur();
    loadFournisseurs();

  } catch (error) {
    console.error('❌ Erreur sauvegarde:', error);
    alert(`Erreur: ${error.message}`);
  }
}

if (btnCloseModalFournisseur) {
  btnCloseModalFournisseur.addEventListener('click', fermerModalFournisseur);
}

if (btnAnnulerFournisseur) {
  btnAnnulerFournisseur.addEventListener('click', fermerModalFournisseur);
}

if (btnSauvegarderFournisseur) {
  btnSauvegarderFournisseur.addEventListener('click', sauvegarderFournisseur);
}

if (formFournisseur) {
  formFournisseur.addEventListener('submit', sauvegarderFournisseur);
}

if (modalFournisseur) {
  modalFournisseur.addEventListener('click', (e) => {
    if (e.target === modalFournisseur || e.target.classList.contains('modal-overlay')) {
      fermerModalFournisseur();
    }
  });
}

/* ========== MODAL DÉTAILS ========== */
const btnCloseModalDetailsFournisseur = document.getElementById('btnCloseModalDetailsFournisseur');
const btnFermerDetailsFournisseur = document.getElementById('btnFermerDetailsFournisseur');
const modalDetailsFournisseur = document.getElementById('modalDetailsFournisseur');

function fermerModalDetailsFournisseur() {
  if (modalDetailsFournisseur) modalDetailsFournisseur.hidden = true;
}

if (btnCloseModalDetailsFournisseur) {
  btnCloseModalDetailsFournisseur.addEventListener('click', fermerModalDetailsFournisseur);
}

if (btnFermerDetailsFournisseur) {
  btnFermerDetailsFournisseur.addEventListener('click', fermerModalDetailsFournisseur);
}

if (modalDetailsFournisseur) {
  modalDetailsFournisseur.addEventListener('click', (e) => {
    if (e.target === modalDetailsFournisseur || e.target.classList.contains('modal-overlay')) {
      fermerModalDetailsFournisseur();
    }
  });
}

/* ========== BOUTON CRÉER FOURNISSEUR ========== */
window.creerFournisseur = function() {
  console.log('➕ Créer un nouveau fournisseur');

  // Réinitialiser le formulaire
  if (formFournisseur) formFournisseur.reset();
  document.getElementById('inputFournisseurId').value = '';
  document.getElementById('inputPays').value = 'France';
  document.getElementById('inputActif').checked = true;

  // Changer le titre du modal
  const modalTitle = document.getElementById('modalFournisseurTitle');
  if (modalTitle) {
    modalTitle.textContent = 'Créer un fournisseur';
  }

  // Ouvrir le modal
  if (modalFournisseur) modalFournisseur.hidden = false;
};

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 SuperAdmin Fournisseurs - Initialisation...');

  // Charger les fournisseurs
  loadFournisseurs();

  // Recherche et filtres
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', appliquerFiltres);
  }

  const filterStatut = document.getElementById('filterStatut');
  if (filterStatut) {
    filterStatut.addEventListener('change', appliquerFiltres);
  }

  const btnResetFilters = document.getElementById('btnResetFilters');
  if (btnResetFilters) {
    btnResetFilters.addEventListener('click', resetFiltres);
  }

  // Bouton créer fournisseur
  const btnCreerFournisseur = document.getElementById('btnCreerFournisseur');
  if (btnCreerFournisseur) {
    btnCreerFournisseur.addEventListener('click', creerFournisseur);
  }

  console.log('✅ SuperAdmin Fournisseurs initialisé');
});
