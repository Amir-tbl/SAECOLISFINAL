/* ================================================================
   SAE-Colis - Page Gestion Fournisseurs SF
   Version API - Utilise l'API suppliers.php au lieu de localStorage
================================================================ */

ready(function() {
  console.log('Page Gestion Fournisseurs (API) - Chargement...');

  let fournisseurSelectionne = null;
  let modeEdition = false;
  let fournisseurIdEnEdition = null;

  const fmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2 });
  const formatEuro = (n) => new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR'}).format(n || 0);
  const formatDate = (d) => {
    if (!d) return '—';
    const date = new Date(d);
    return date.toLocaleDateString('fr-FR');
  };

  /* ========== CHARGEMENT DEPUIS L'API ========== */
  async function loadFournisseurs() {
    try {
      const response = await fetch('/sae-colis/api/suppliers.php?action=list&include_inactive=1');
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Erreur chargement fournisseurs');
      }

      return data.suppliers || [];
    } catch (error) {
      console.error('❌ Erreur chargement fournisseurs:', error);
      alert(`⚠️ Impossible de charger les fournisseurs.\n\n${error.message}`);
      return [];
    }
  }

  /* ========== CHARGEMENT KPI ========== */
  async function updateKPI() {
    const fournisseurs = await loadFournisseurs();
    const total = fournisseurs.length;
    const actifs = fournisseurs.filter(f => f.actif === 1 || f.actif === '1').length;

    const kpiTotal = document.getElementById('kpiTotalFourn');
    const kpiActifs = document.getElementById('kpiActifs');
    const kpiMois = document.getElementById('kpiCommandesMois');
    const kpiDelai = document.getElementById('kpiDelaiMoyen');

    if (kpiTotal) kpiTotal.textContent = total;
    if (kpiActifs) kpiActifs.textContent = actifs;
    if (kpiMois) kpiMois.textContent = '—';
    if (kpiDelai) kpiDelai.textContent = '—';
  }

  /* ========== CHARGEMENT TABLEAU ========== */
  async function loadTableau() {
    const tbody = document.getElementById('tableBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:40px;"><div class="spinner" style="display:inline-block; width:24px; height:24px; border:3px solid #f3f3f3; border-top:3px solid #1E2A52; border-radius:50%;"></div> Chargement...</td></tr>';

    const fournisseurs = await loadFournisseurs();

    tbody.innerHTML = '';

    if (fournisseurs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:40px; color:#999;">Aucun fournisseur enregistré</td></tr>';
      return;
    }

    fournisseurs.forEach(fourn => {
      const tr = document.createElement('tr');
      const isActif = fourn.actif === 1 || fourn.actif === '1';

      if (!isActif) {
        tr.style.opacity = '0.6';
      }

      const delaiMoyenAffiche = fourn.delai_moyen && fourn.delai_moyen > 0 ? `${fourn.delai_moyen}j` : '—';

      tr.innerHTML = `
        <td><strong>${fourn.nom}</strong></td>
        <td class="hide-mobile">${fourn.email || '—'}</td>
        <td class="hide-mobile">${fourn.telephone || '—'}</td>
        <td style="text-align:center;" class="hide-tablet">${delaiMoyenAffiche}</td>
        <td><span class="badge ${isActif ? 'b-green' : 'b-grey'}">${isActif ? 'Actif' : 'Inactif'}</span></td>
        <td style="text-align:right; padding-right:16px; white-space: nowrap;">
          <button class="btn-ghost btn-sm" data-id="${fourn.id}" data-action="details" title="Voir les détails">Détails</button>
          <button class="btn-ghost btn-sm" data-id="${fourn.id}" data-action="modifier" style="margin-left:8px;" title="Modifier ce fournisseur">Modifier</button>
          <button class="btn-ghost btn-sm btn-danger" data-id="${fourn.id}" data-action="supprimer" style="margin-left:8px; color:#EF4444;" title="Supprimer ce fournisseur">✕</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // Événements
    tbody.querySelectorAll('.btn-sm').forEach(btn => {
      btn.addEventListener('click', async function() {
        const id = parseInt(this.getAttribute('data-id'));
        const action = this.getAttribute('data-action');
        if (action === 'details') {
          await ouvrirModalDetails(id);
        } else if (action === 'modifier') {
          await modifierFournisseur(id);
        } else if (action === 'supprimer') {
          await ouvrirModalSupprimer(id);
        }
      });
    });

    await updateKPI();
  }

  /* ========== RECHERCHE ========== */
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', function() {
      const query = this.value.toLowerCase();
      const rows = document.querySelectorAll('#tableBody tr');

      rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(query)) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }

  /* ========== MODAL DÉTAILS ========== */
  async function ouvrirModalDetails(id) {
    try {
      const response = await fetch(`/sae-colis/api/suppliers.php?action=get&id=${id}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Fournisseur introuvable');
      }

      fournisseurSelectionne = data.supplier;

      const isActif = fournisseurSelectionne.actif === 1 || fournisseurSelectionne.actif === '1';

      const detailsHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 16px;">
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Email</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.email || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Téléphone</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.telephone || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Adresse</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.adresse || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Ville</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.ville || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Code Postal</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.code_postal || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Pays</div>
            <div style="font-weight: 600;">${fournisseurSelectionne.pays || '—'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Statut</div>
            <span class="badge ${isActif ? 'b-green' : 'b-grey'}">${isActif ? 'Actif' : 'Inactif'}</span>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Ajouté le</div>
            <div style="font-weight: 600;">${formatDate(fournisseurSelectionne.date_creation)}</div>
          </div>
        </div>
      `;

      document.getElementById('fournisseurDetails').innerHTML = detailsHTML;

      const detailNbCmd = document.getElementById('detailNbCmd');
      const detailMontant = document.getElementById('detailMontant');
      const detailDelai = document.getElementById('detailDelai');
      const detailTaux = document.getElementById('detailTaux');
      const dernieresCommandes = document.getElementById('dernieresCommandes');

      if (detailNbCmd) detailNbCmd.textContent = '—';
      if (detailMontant) detailMontant.textContent = '—';
      if (detailDelai) detailDelai.textContent = '—';
      if (detailTaux) detailTaux.textContent = '—';
      if (dernieresCommandes) dernieresCommandes.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">Statistiques non disponibles</p>';

      document.getElementById('modalDetails').removeAttribute('hidden');
    } catch (error) {
      console.error('❌ Erreur chargement détails:', error);
      alert(`⚠️ ${error.message}`);
    }
  }

  function fermerModalDetails() {
    document.getElementById('modalDetails').setAttribute('hidden', '');
    fournisseurSelectionne = null;
  }

  const btnCloseDetails = document.getElementById('btnCloseDetails');
  const btnFermerDetails = document.getElementById('btnFermerDetails');
  const btnModifierDetails = document.getElementById('btnModifierDetails');
  const btnSupprimerDetails = document.getElementById('btnSupprimerDetails');

  if (btnCloseDetails) btnCloseDetails.addEventListener('click', fermerModalDetails);
  if (btnFermerDetails) btnFermerDetails.addEventListener('click', fermerModalDetails);

  if (btnModifierDetails) {
    btnModifierDetails.addEventListener('click', () => {
      if (!fournisseurSelectionne) return;
      fermerModalDetails();
      modifierFournisseur(fournisseurSelectionne.id);
    });
  }

  if (btnSupprimerDetails) {
    btnSupprimerDetails.addEventListener('click', () => {
      if (!fournisseurSelectionne) return;
      fermerModalDetails();
      ouvrirModalSupprimer(fournisseurSelectionne.id);
    });
  }

  /* ========== MODAL AJOUTER/MODIFIER ========== */
  async function modifierFournisseur(id) {
    try {
      const response = await fetch(`/sae-colis/api/suppliers.php?action=get&id=${id}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Fournisseur introuvable');
      }

      modeEdition = true;
      fournisseurSelectionne = data.supplier;
      fournisseurIdEnEdition = fournisseurSelectionne.id;

      document.getElementById('modalTitle').textContent = 'Modifier un fournisseur';
      document.getElementById('fournNom').value = fournisseurSelectionne.nom || '';
      document.getElementById('fournEmail').value = fournisseurSelectionne.email || '';
      document.getElementById('fournTel').value = fournisseurSelectionne.telephone || '';
      document.getElementById('fournAdresse').value = fournisseurSelectionne.adresse || '';

      document.getElementById('modalFournisseur').removeAttribute('hidden');
    } catch (error) {
      console.error('❌ Erreur chargement fournisseur:', error);
      alert(`⚠️ ${error.message}`);
    }
  }

  function ouvrirModalAjout() {
    modeEdition = false;
    fournisseurSelectionne = null;
    fournisseurIdEnEdition = null;

    document.getElementById('modalTitle').textContent = 'Ajouter un fournisseur';
    document.getElementById('fournNom').value = '';
    document.getElementById('fournEmail').value = '';
    document.getElementById('fournTel').value = '';
    document.getElementById('fournAdresse').value = '';

    document.getElementById('modalFournisseur').removeAttribute('hidden');
  }

  function fermerModalAjout() {
    document.getElementById('modalFournisseur').setAttribute('hidden', '');
    modeEdition = false;
    fournisseurSelectionne = null;
    fournisseurIdEnEdition = null;
  }

  const btnAjouter = document.getElementById('btnAjouterFournisseur');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnAnnuler = document.getElementById('btnAnnuler');
  const btnSauvegarder = document.getElementById('btnSauvegarder');

  if (btnAjouter) btnAjouter.addEventListener('click', ouvrirModalAjout);
  if (btnCloseModal) btnCloseModal.addEventListener('click', fermerModalAjout);
  if (btnAnnuler) btnAnnuler.addEventListener('click', fermerModalAjout);

  /* ========== SOUMETTRE FORMULAIRE ========== */
  if (btnSauvegarder) {
    btnSauvegarder.addEventListener('click', async function(e) {
      e.preventDefault();

      const nom = document.getElementById('fournNom').value.trim();
      const email = document.getElementById('fournEmail').value.trim();
      const telephone = document.getElementById('fournTel').value.trim();
      const adresse = document.getElementById('fournAdresse').value.trim();

      if (!nom || !email) {
        alert('⚠️ Le nom et l\'email sont obligatoires');
        return;
      }

      try {
        const action = modeEdition ? 'update' : 'create';
        const body = { nom, email, telephone, adresse, code_postal: '', ville: '', pays: 'France' };

        if (modeEdition && fournisseurIdEnEdition) {
          body.id = fournisseurIdEnEdition;
        }

        console.log('📤 Envoi:', action, body);

        const response = await fetch(`/sae-colis/api/suppliers.php?action=${action}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        const data = await response.json();
        console.log('📥 Réponse:', data);

        if (!data.success) {
          throw new Error(data.error || 'Erreur lors de l\'opération');
        }

        alert(`✅ Fournisseur ${modeEdition ? 'modifié' : 'créé'} avec succès !`);
        fermerModalAjout();
        await loadTableau();

      } catch (error) {
        console.error('❌ Erreur:', error);
        alert(`⚠️ ${error.message}`);
      }
    });
  }

  /* ========== MODAL CONFIRMATION SUPPRESSION ========== */
  let fournisseurASupprimerId = null;

  async function ouvrirModalSupprimer(id) {
    try {
      const response = await fetch(`/sae-colis/api/suppliers.php?action=get&id=${id}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Fournisseur introuvable');
      }

      fournisseurASupprimerId = id;
      document.getElementById('confirmFournisseurNom').textContent = data.supplier.nom;
      document.getElementById('modalConfirmSupprimer').removeAttribute('hidden');
    } catch (error) {
      console.error('❌ Erreur:', error);
      alert(`⚠️ ${error.message}`);
    }
  }

  function fermerModalSupprimer() {
    document.getElementById('modalConfirmSupprimer').setAttribute('hidden', '');
    fournisseurASupprimerId = null;
  }

  async function confirmerSuppression() {
    if (!fournisseurASupprimerId) return;

    try {
      // On désactive le fournisseur au lieu de le supprimer
      const response = await fetch('/sae-colis/api/suppliers.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: fournisseurASupprimerId })
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Erreur lors de la suppression');
      }

      alert(`✅ ${data.message}`);
      fermerModalSupprimer();
      await loadTableau();

    } catch (error) {
      console.error('❌ Erreur:', error);
      alert(`⚠️ ${error.message}`);
    }
  }

  const btnAnnulerSupprimer = document.getElementById('btnAnnulerSupprimer');
  const btnConfirmerSupprimer = document.getElementById('btnConfirmerSupprimer');
  const btnCloseConfirm = document.getElementById('btnCloseConfirm');

  if (btnAnnulerSupprimer) btnAnnulerSupprimer.addEventListener('click', fermerModalSupprimer);
  if (btnConfirmerSupprimer) btnConfirmerSupprimer.addEventListener('click', confirmerSuppression);
  if (btnCloseConfirm) btnCloseConfirm.addEventListener('click', fermerModalSupprimer);

  // Fermer les modales en cliquant sur l'overlay
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', function() {
      this.parentElement.setAttribute('hidden', '');
    });
  });

  /* ========== INITIALISATION ========== */
  loadTableau();

  console.log('✅ Page Fournisseurs (API) chargée avec succès');
});
