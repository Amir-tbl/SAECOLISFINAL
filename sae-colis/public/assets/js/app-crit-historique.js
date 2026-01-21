/* ================================================================
   SAE-Colis - Historique CRIT
   Afficher tous les colis traités (réceptionnés et distribués)
================================================================ */

const formatDateFR = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
};

let colisTraites = [];
let colisFiltres = [];

/* ========== RÉCUPÉRER LES COLIS TRAITÉS ========== */
async function getColisTraites() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) {
      console.error('Erreur API:', data.error);
      return [];
    }

    // Filtrer pour les colis CRIT (bc_envoye, expediee, recue_iut, livree)
    const colis = data.orders.filter(o => ['bc_envoye', 'expediee', 'recue_iut', 'livree'].includes(o.statut));

    // Mapper vers le format attendu par le code
    return colis.map(c => ({
      id: c.id,
      numeroCommande: c.numero_commande,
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
      statut: c.statut,
      statutLabel: getStatutLabel(c.statut),
      anomalie: false,
      dateExpedition: c.date_expedition || c.date_creation,
      dateReceptionIUT: c.date_reception_iut,
      dateLivraison: c.date_livraison,
      piecesJointes: []
    }));
  } catch (error) {
    console.error('Erreur chargement colis:', error);
    return [];
  }
}

function getStatutLabel(statut) {
  const labels = {
    'bc_envoye': 'BC envoyé',
    'expediee': 'Expédiée',
    'recue_iut': 'Reçu à l\'IUT',
    'livree': 'Livré'
  };
  return labels[statut] || statut;
}

/* ========== AFFICHER LES KPIs ========== */
function afficherKPIs() {
  const total = colisFiltres.length;

  const aujourdhui = new Date();
  const debutMois = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1);

  // Ce mois
  const mois = colisFiltres.filter(c => {
    const date = new Date(c.dateReceptionIUT || c.dateLivraison);
    return date >= debutMois;
  }).length;

  // Délai moyen de distribution
  const colisDistribues = colisFiltres.filter(c => c.statut === 'livree' && c.dateReceptionIUT && c.dateLivraison);
  let delaiMoyen = 0;
  if (colisDistribues.length > 0) {
    const delais = colisDistribues.map(c => {
      const dateRecep = new Date(c.dateReceptionIUT);
      const dateLiv = new Date(c.dateLivraison);
      return Math.ceil((dateLiv - dateRecep) / (1000 * 60 * 60 * 24));
    });
    delaiMoyen = Math.round(delais.reduce((sum, d) => sum + d, 0) / delais.length * 10) / 10;
  }

  // Anomalies
  const anomalies = colisFiltres.filter(c => c.anomalie).length;

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiMois').textContent = mois;
  document.getElementById('kpiDelaiMoyen').textContent = delaiMoyen ? `${delaiMoyen} j` : '0 j';
  document.getElementById('kpiAnomalies').textContent = anomalies;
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
          Aucun colis traité trouvé
        </td>
      </tr>
    `;
    return;
  }

  // Trier par date de réception (plus récent en premier)
  colisFiltres.sort((a, b) => {
    const dateA = new Date(a.dateReceptionIUT || a.dateLivraison || a.dateExpedition);
    const dateB = new Date(b.dateReceptionIUT || b.dateLivraison || b.dateExpedition);
    return dateB - dateA;
  });

  const STATUT_BADGE = {
    'bc_envoye': { class: 'b-grey', label: '⏳ En attente expédition' },
    'expediee': { class: 'b-blue', label: '📦 Expédiée' },
    'recue_iut': { class: 'b-green', label: '✓ Reçue IUT' },
    'livree': { class: 'b-green', label: '✓ Livrée' }
  };

  colisFiltres.forEach(c => {
    const badge = STATUT_BADGE[c.statut] || { class: 'b-grey', label: c.statut };
    const dateAffichee = c.dateLivraison || c.dateReceptionIUT || c.dateExpedition;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${c.numeroCommande}</strong></td>
      <td>${c.fournisseur?.nom || '—'}</td>
      <td>${c.demandeur?.nom || '—'}</td>
      <td>${c.livraison?.instructions || '—'}</td>
      <td>${formatDateFR(dateAffichee)}</td>
      <td><span class="badge ${badge.class}">${badge.label}</span></td>
      <td style="text-align: right; padding-right: 16px;">
        <button class="btn btn-sm btn-ghost" onclick="afficherDetails(${c.id})">
          Détails
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* ========== FILTRES ========== */
function appliquerFiltres() {
  const filterPeriode = document.getElementById('filterPeriode')?.value || 'all';
  const filterDept = document.getElementById('filterDepartement')?.value || '';
  const filterStatut = document.getElementById('filterStatut')?.value || '';
  const searchQuery = document.getElementById('searchInput')?.value.toLowerCase() || '';

  const aujourdhui = new Date();
  const debutJour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  const debutSemaine = new Date(aujourdhui);
  debutSemaine.setDate(aujourdhui.getDate() - aujourdhui.getDay() + 1);
  const debutMois = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1);
  const debutAnnee = new Date(aujourdhui.getFullYear(), 0, 1);

  colisFiltres = colisTraites.filter(c => {
    // Filtre période
    if (filterPeriode !== 'all') {
      const date = new Date(c.dateReceptionIUT || c.dateLivraison);
      if (filterPeriode === 'today' && date < debutJour) return false;
      if (filterPeriode === 'week' && date < debutSemaine) return false;
      if (filterPeriode === 'month' && date < debutMois) return false;
      if (filterPeriode === 'year' && date < debutAnnee) return false;
    }

    // Filtre département
    if (filterDept && c.demandeur?.departement !== filterDept) return false;

    // Filtre statut
    if (filterStatut) {
      if (filterStatut === 'recue_iut' && c.statut !== 'recue_iut') return false;
      if (filterStatut === 'livree' && c.statut !== 'livree') return false;
      if (filterStatut === 'anomalie' && !c.anomalie) return false;
    }

    // Recherche
    if (searchQuery) {
      const searchableText = `
        ${c.numeroCommande}
        ${c.demandeur?.nom || ''}
        ${c.demandeur?.departement || ''}
        ${c.fournisseur?.nom || ''}
      `.toLowerCase();
      if (!searchableText.includes(searchQuery)) return false;
    }

    return true;
  });

  afficherKPIs();
  afficherTableau();
}

function initialiserFiltres() {
  ['filterPeriode', 'filterDepartement', 'filterStatut'].forEach(id => {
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
      document.getElementById('filterPeriode').value = 'all';
      ['filterDepartement', 'filterStatut'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      if (searchInput) searchInput.value = '';
      appliquerFiltres();
    });
  }
}

/* ========== AFFICHER DÉTAILS ========== */
window.afficherDetails = function(colisId) {
  const colis = colisTraites.find(c => c.id === colisId);
  if (!colis) return;

  let delai = '—';
  let delaiJours = null;
  if (colis.dateReceptionIUT && colis.dateLivraison) {
    const dr = new Date(colis.dateReceptionIUT);
    const dd = new Date(colis.dateLivraison);
    delaiJours = Math.ceil((dd - dr) / (1000 * 60 * 60 * 24));
    delai = `${delaiJours} jour${delaiJours > 1 ? 's' : ''}`;
  }

  const modalDetailsContent = document.getElementById('modalColisDetails');
  if (!modalDetailsContent) return;

  const estDistribue = colis.statut === 'livree';
  const aAnomalie = colis.anomalie;

  modalDetailsContent.innerHTML = `
    <div style="display: grid; gap: 20px;">
      <!-- En-tête -->
      <div style="padding: 16px; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); border-radius: 8px; color: white;">
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${colis.numeroCommande}</div>
        <div style="opacity: 0.9;">Statut : ${colis.statutLabel || (estDistribue ? 'Distribué' : 'Reçu à l\'IUT')}</div>
      </div>

      ${aAnomalie ? `
      <div style="padding: 12px; background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 6px;">
        <div style="font-weight: 600; color: #d97706; margin-bottom: 4px;">⚠️ ANOMALIE SIGNALÉE</div>
        <div style="color: #92400e; font-size: 14px;">${typeof aAnomalie === 'string' ? aAnomalie : 'Une anomalie a été signalée pour ce colis.'}</div>
      </div>
      ` : ''}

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
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE RÉCEPTION IUT</div>
            <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(colis.dateReceptionIUT)}</div>
          </div>
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE DISTRIBUTION</div>
            <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(colis.dateLivraison)}</div>
          </div>
        </div>

        ${delaiJours !== null ? `
        <div style="padding: 12px; background: ${delaiJours > 2 ? '#fef2f2' : '#f0fdf4'}; border-radius: 6px;">
          <div style="font-size: 12px; color: ${delaiJours > 2 ? '#dc2626' : '#16a34a'}; margin-bottom: 4px;">DÉLAI DE DISTRIBUTION</div>
          <div style="font-weight: 600; color: ${delaiJours > 2 ? '#dc2626' : '#16a34a'};">${delai}${delaiJours > 2 ? ' ⚠️' : ' ✓'}</div>
        </div>
        ` : ''}
      </div>
    </div>
  `;

  const modal = document.getElementById('modalDetails');
  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) modalTitle.textContent = `Détails du colis ${colis.numeroCommande}`;
  if (modal) modal.hidden = false;
};

/* ========== FERMER MODAL DÉTAILS ========== */
function fermerModalDetails() {
  const modal = document.getElementById('modalDetails');
  if (modal) modal.hidden = true;
}

ready(function() {
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnFermer = document.getElementById('btnFermer');
  const modalDetails = document.getElementById('modalDetails');

  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', fermerModalDetails);
  }
  if (btnFermer) {
    btnFermer.addEventListener('click', fermerModalDetails);
  }
  if (modalDetails) {
    modalDetails.addEventListener('click', (e) => {
      if (e.target === modalDetails || e.target.classList.contains('modal-overlay')) {
        fermerModalDetails();
      }
    });
  }
});

/* ========== EXPORT CSV ========== */
function exporterCSV() {
  if (colisFiltres.length === 0) {
    alert('Aucun colis à exporter');
    return;
  }

  const headers = ['N° Commande', 'Destinataire', 'Département', 'Fournisseur', 'Date réception', 'Date distribution', 'Délai (j)'];
  const rows = colisFiltres.map(c => {
    let delai = '';
    if (c.dateReceptionIUT && c.dateLivraison) {
      const dr = new Date(c.dateReceptionIUT);
      const dd = new Date(c.dateLivraison);
      delai = Math.ceil((dd - dr) / (1000 * 60 * 60 * 24));
    }

    return [
      c.numeroCommande,
      c.livraison?.destinataire || c.demandeur?.nom || '—',
      c.demandeur?.departement || '—',
      c.fournisseur?.nom || '—',
      formatDateFR(c.dateReceptionIUT),
      formatDateFR(c.dateLivraison),
      delai
    ];
  });

  const csvContent = [
    headers.join(';'),
    ...rows.map(row => row.join(';'))
  ].join('\n');

  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `historique_crit_${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/* ========== CHARGER DONNÉES ========== */
async function chargerDonnees() {
  colisTraites = await getColisTraites();
  colisFiltres = [...colisTraites];
  afficherKPIs();
  afficherTableau();
}

/* ========== INITIALISATION ========== */
ready(function() {
  chargerDonnees();
  initialiserFiltres();

  // Export CSV
  const btnExportCSV = document.getElementById('btnExportCSV');
  if (btnExportCSV) {
    btnExportCSV.addEventListener('click', exporterCSV);
  }
});
