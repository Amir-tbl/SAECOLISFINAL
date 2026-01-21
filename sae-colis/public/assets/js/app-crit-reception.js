/* ================================================================
   SAE-Colis - Page Réception CRIT
   Afficher et réceptionner les colis expédiés
================================================================ */

const formatDateFR = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
};

let colisExpedies = [];
let colisFiltres = [];

/* ========== RÉCUPÉRER LES COLIS EXPÉDIÉS ========== */
async function getColisExpedies() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) {
      console.error('Erreur API:', data.error);
      return [];
    }

    // Filtrer pour les colis expédiés ou BC envoyé
    const colis = data.orders.filter(o => ['bc_envoye', 'expediee'].includes(o.statut));

    // Mapper vers le format attendu par le code
    return colis.map(c => ({
      id: c.id,
      numeroCommande: c.numero_commande,
      statut: c.statut,
      demandeur: {
        nom: c.demandeur_nom || '—',
        departement: c.demandeur_departement || '—'
      },
      fournisseur: { nom: c.fournisseur_nom || '—' },
      livraison: {
        destinataire: c.demandeur_nom || '—',
        instructions: c.lieu_livraison || '—',
        adresse: c.lieu_livraison || '—'
      },
      numeroSuivi: c.numero_suivi || '—',
      dateExpedition: c.date_expedition || c.date_creation,
      piecesJointes: []
    }));
  } catch (error) {
    console.error('Erreur chargement colis:', error);
    return [];
  }
}

/* ========== AFFICHER LES KPIs ========== */
function afficherKPIs() {
  const total = colisFiltres.length;

  const aujourdhui = new Date();
  const debutJour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());

  // Compter les colis expédiés aujourd'hui
  const recusAujourdhui = 0; // Pour l'instant, aucun réceptionné aujourd'hui dans la simulation

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiRecusAujourdhui').textContent = recusAujourdhui;
}

/* ========== AFFICHER LE TABLEAU ========== */
function afficherTableau() {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (colisFiltres.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: #94a3b8;">
          ✅ Aucun colis en attente de réception
        </td>
      </tr>
    `;
    return;
  }

  const STATUT_BADGE = {
    'bc_envoye': { class: 'b-grey', label: '⏳ En attente expédition' },
    'expediee': { class: 'b-blue', label: '📦 Expédiée' }
  };

  colisFiltres.forEach(c => {
    const badge = STATUT_BADGE[c.statut] || { class: 'b-grey', label: c.statut };

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${c.numeroCommande}</strong></td>
      <td>${c.fournisseur?.nom || '—'}</td>
      <td>${c.demandeur?.nom || '—'}</td>
      <td>${c.livraison?.instructions || '—'}</td>
      <td>${formatDateFR(c.dateExpedition)}</td>
      <td><span class="badge ${badge.class}">${badge.label}</span></td>
      <td style="text-align: right; padding-right: 16px;">
        <div style="display: flex; gap: 6px; justify-content: flex-end;">
          <button class="btn btn-sm" onclick="ouvrirModalReception(${c.id})" style="background: #10b981; color: white;">
            ✓ Marquer reçu
          </button>
          <button class="btn btn-sm btn-ghost" onclick="afficherDetails(${c.id})">
            Détails
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* ========== FILTRES ========== */
function appliquerFiltres() {
  const filterDept = document.getElementById('filterDepartement')?.value || '';
  const filterFourn = document.getElementById('filterFournisseur')?.value || '';
  const searchQuery = document.getElementById('searchInput')?.value.toLowerCase() || '';

  colisFiltres = colisExpedies.filter(c => {
    // Filtre département
    if (filterDept && c.demandeur?.departement !== filterDept) return false;

    // Filtre fournisseur
    if (filterFourn && !c.fournisseur?.nom?.includes(filterFourn)) return false;

    // Recherche
    if (searchQuery) {
      const searchableText = `
        ${c.numeroCommande}
        ${c.demandeur?.nom || ''}
        ${c.demandeur?.departement || ''}
        ${c.fournisseur?.nom || ''}
        ${c.numeroSuivi || ''}
      `.toLowerCase();
      if (!searchableText.includes(searchQuery)) return false;
    }

    return true;
  });

  afficherKPIs();
  afficherTableau();
}

function initialiserFiltres() {
  ['filterDepartement', 'filterFournisseur'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', appliquerFiltres);
  });

  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', appliquerFiltres);
  }

  const btnReset = document.getElementById('btnResetFilters');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      ['filterDepartement', 'filterFournisseur'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      if (searchInput) searchInput.value = '';
      appliquerFiltres();
    });
  }
}

/* ========== AFFICHER DÉTAILS (lecture seule) ========== */
window.afficherDetails = function(colisId) {
  const colis = colisExpedies.find(c => c.id === colisId);
  if (!colis) return;

  const aujourdhui = new Date();
  const dateExp = new Date(colis.dateExpedition);
  const joursTransit = Math.ceil((aujourdhui - dateExp) / (1000 * 60 * 60 * 24));

  const modalDetailsContent = document.getElementById('modalDetailsContent');
  if (!modalDetailsContent) return;

  modalDetailsContent.innerHTML = `
    <div style="display: grid; gap: 20px;">
      <!-- En-tête -->
      <div style="padding: 16px; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); border-radius: 8px; color: white;">
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${colis.numeroCommande}</div>
        <div style="opacity: 0.9;">Statut : En attente de réception</div>
      </div>

      <!-- Informations principales -->
      <div style="display: grid; gap: 12px;">
        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DESTINATAIRE</div>
          <div style="font-weight: 600; color: #1E2A52;">${colis.livraison?.destinataire || colis.demandeur?.nom || '—'}</div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DÉPARTEMENT</div>
            <div style="font-weight: 600; color: #1E2A52;">${colis.demandeur?.departement || '—'}</div>
          </div>
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">FOURNISSEUR</div>
            <div style="font-weight: 600; color: #1E2A52;">${colis.fournisseur?.nom || '—'}</div>
          </div>
        </div>

        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">LIEU DE LIVRAISON</div>
          <div style="font-weight: 600; color: #1E2A52;">${colis.livraison?.instructions || colis.livraison?.adresse || '—'}</div>
        </div>

        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">NUMÉRO DE SUIVI</div>
          <div style="font-weight: 600; color: #1E2A52; font-family: monospace;">${colis.numeroSuivi || '—'}</div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE EXPÉDITION</div>
            <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(colis.dateExpedition)}</div>
          </div>
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">JOURS EN TRANSIT</div>
            <div style="font-weight: 600; color: #1E2A52;">${joursTransit} jour${joursTransit > 1 ? 's' : ''}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const modal = document.getElementById('modalDetails');
  const modalTitle = document.getElementById('modalDetailsTitle');
  if (modalTitle) modalTitle.textContent = `Détails du colis ${colis.numeroCommande}`;
  if (modal) modal.hidden = false;
};

/* ========== FERMER MODAL DÉTAILS ========== */
function fermerModalDetails() {
  const modal = document.getElementById('modalDetails');
  if (modal) modal.hidden = true;
}

document.addEventListener('DOMContentLoaded', function() {
  const btnCloseModalDetails = document.getElementById('btnCloseModalDetails');
  const btnFermerDetails = document.getElementById('btnFermerDetails');
  const modalDetails = document.getElementById('modalDetails');

  if (btnCloseModalDetails) {
    btnCloseModalDetails.addEventListener('click', fermerModalDetails);
  }
  if (btnFermerDetails) {
    btnFermerDetails.addEventListener('click', fermerModalDetails);
  }
  if (modalDetails) {
    modalDetails.addEventListener('click', (e) => {
      if (e.target === modalDetails || e.target.classList.contains('modal-overlay')) {
        fermerModalDetails();
      }
    });
  }
});

/* ========== OUVRIR MODAL DE RÉCEPTION ========== */
window.ouvrirModalReception = async function(colisId) {
  const colis = colisExpedies.find(c => c.id === colisId);
  if (!colis) return;

  if (!confirm(`Confirmer la réception du colis ${colis.numeroCommande} ?`)) return;

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=mark_received', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: colisId })
    });

    const data = await response.json();
    if (data.success) {
      alert('✅ Colis marqué comme reçu !');
      await chargerDonnees();
    } else {
      throw new Error(data.error);
    }
  } catch (error) {
    alert(`❌ Erreur: ${error.message}`);
  }
};

/* ========== CHARGER DONNÉES ========== */
async function chargerDonnees() {
  colisExpedies = await getColisExpedies();
  colisFiltres = [...colisExpedies];
  afficherKPIs();
  afficherTableau();
}

/* ========== INITIALISATION ========== */
ready(function() {
  chargerDonnees();
  initialiserFiltres();
});
