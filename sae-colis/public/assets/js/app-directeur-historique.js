/* ================================================================
   SAE-Colis - Historique signatures (Directeur)
   Afficher tous les BC signés (lecture seule)
================================================================ */

const formatEuro = (n) => new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'}).format(n ?? 0);
const formatDateFR = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
};

let bcSignes = [];
let bcFiltres = [];
let bcSelectionne = null;

/* ========== RÉCUPÉRER LES BC SIGNÉS ========== */
async function getBCSignes() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list&statut=signee');
    const data = await response.json();

    if (data.success) {
      return data.orders || [];
    }
    return [];
  } catch (error) {
    console.error('Erreur chargement BC signés:', error);
    return [];
  }
}

/* ========== AFFICHER LES KPIs ========== */
function afficherKPIs() {
  const total = bcFiltres.length;

  const aujourdhui = new Date();
  const debutMois = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1);

  const mois = bcFiltres.filter(bc => {
    const dateSign = new Date(bc.date_signature);
    return dateSign >= debutMois;
  }).length;

  const montantTotal = bcFiltres.reduce((sum, bc) => sum + parseFloat(bc.montant_ttc || 0), 0);

  // Calculer délai moyen
  let delaiMoyen = 0;
  if (bcFiltres.length > 0) {
    const delais = bcFiltres.map(bc => {
      const dateValidation = new Date(bc.date_validation || bc.date_creation);
      const dateSignature = new Date(bc.date_signature);
      return Math.ceil((dateSignature - dateValidation) / (1000 * 60 * 60 * 24));
    });
    delaiMoyen = Math.round(delais.reduce((sum, d) => sum + d, 0) / delais.length * 10) / 10;
  }

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiMois').textContent = mois;
  document.getElementById('kpiMontantTotal').textContent = formatEuro(montantTotal);
  document.getElementById('kpiDelaiMoyen').textContent = delaiMoyen ? `${delaiMoyen} j` : '0 j';
}

/* ========== AFFICHER LE TABLEAU ========== */
function afficherTableau() {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (bcFiltres.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; padding: 40px; color: #94a3b8;">
          Aucun BC signé trouvé
        </td>
      </tr>
    `;
    return;
  }

  // Trier par date de signature (plus récent en premier)
  bcFiltres.sort((a, b) => {
    const dateA = new Date(a.date_signature);
    const dateB = new Date(b.date_signature);
    return dateB - dateA;
  });

  bcFiltres.forEach(bc => {
    const dateValidation = new Date(bc.date_validation || bc.date_creation);
    const dateSignature = new Date(bc.date_signature);
    const delaiSignature = Math.ceil((dateSignature - dateValidation) / (1000 * 60 * 60 * 24));

    // Déterminer le statut actuel
    const statutMap = {
      'signee': { label: 'Signée', color: '#3b82f6' },
      'bc_envoye': { label: 'BC envoyé', color: '#8b5cf6' },
      'expediee': { label: 'Expédiée', color: '#f59e0b' },
      'recue_iut': { label: 'Reçue IUT', color: '#06b6d4' },
      'livree': { label: 'Livrée', color: '#10b981' },
      'payee': { label: 'Payée', color: '#2BAE66' }
    };
    const statut = statutMap[bc.statut] || { label: bc.statut, color: '#64748b' };

    const nbPJ = bc.nb_pieces_jointes || 0;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>#BC-${bc.id}</strong></td>
      <td>${bc.demandeur_nom || '—'}</td>
      <td>${bc.demandeur_departement || bc.departement || '—'}</td>
      <td>${bc.fournisseur_nom || '—'}</td>
      <td><strong>${formatEuro(parseFloat(bc.montant_ttc || 0))}</strong></td>
      <td>${formatDateFR(bc.date_signature)}</td>
      <td>${delaiSignature} j</td>
      <td style="text-align:center;">
        ${genererBadgePiecesJointes(nbPJ)}
      </td>
      <td>
        <span style="display: inline-block; padding: 4px 8px; background: ${statut.color}; color: white; border-radius: 4px; font-size: 12px; font-weight: 600;">
          ${statut.label}
        </span>
      </td>
      <td style="text-align: right; padding-right: 16px;">
        <button class="btn btn-sm btn-ghost" onclick="afficherDetails(${bc.id})">
          👁️ Voir détails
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

  bcFiltres = bcSignes.filter(bc => {
    // Filtre période
    if (filterPeriode !== 'all') {
      const dateSign = new Date(bc.date_signature);
      if (filterPeriode === 'today' && dateSign < debutJour) return false;
      if (filterPeriode === 'week' && dateSign < debutSemaine) return false;
      if (filterPeriode === 'month' && dateSign < debutMois) return false;
      if (filterPeriode === 'year' && dateSign < debutAnnee) return false;
    }

    // Filtre département
    if (filterDept && bc.demandeur_departement !== filterDept && bc.departement !== filterDept) return false;

    // Filtre statut
    if (filterStatut && bc.statut !== filterStatut) return false;

    // Recherche
    if (searchQuery) {
      const searchableText = `
        #BC-${bc.id}
        ${bc.demandeur_nom || ''}
        ${bc.demandeur_departement || bc.departement || ''}
        ${bc.fournisseur_nom || ''}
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
window.afficherDetails = async function(bcId) {
  try {
    // Charger les détails depuis l'API
    const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${bcId}`);
    const data = await response.json();

    if (!data.success || !data.order) {
      alert('Erreur lors du chargement des détails');
      return;
    }

    // Charger les pièces jointes
    const attachmentsResponse = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${bcId}`);
    const attachmentsData = await attachmentsResponse.json();

    bcSelectionne = data.order;
    bcSelectionne.attachments = attachmentsData.success ? attachmentsData.attachments : [];

    remplirModalDetails(bcSelectionne);
    document.getElementById('modalDetails').removeAttribute('hidden');
  } catch (error) {
    console.error('Erreur chargement détails:', error);
    alert('Erreur lors du chargement des détails');
  }
};

/* ========== REMPLIR MODAL DÉTAILS ========== */
function remplirModalDetails(bc) {
  const modalBody = document.getElementById('modalBCDetails');

  // Description (si présente)
  const descriptionHTML = bc.description ? `
    <div style="margin-bottom: 16px; padding: 16px; background: #fffbea; border-left: 4px solid #fbbf24; border-radius: 4px;">
      <div style="font-weight: 600; margin-bottom: 8px; color: #1E2A52;">📝 Description de la commande</div>
      <div style="color: #666; white-space: pre-wrap;">${bc.description}</div>
    </div>
  ` : '';

  // Pièces jointes
  let attachmentsHTML = '';
  if (bc.attachments && bc.attachments.length > 0) {
    const bcSigne = bc.attachments.find(a => a.categorie === 'bc_signe');
    const bcOriginal = bc.attachments.find(a => a.categorie === 'bon_commande');

    if (bcSigne || bcOriginal) {
      attachmentsHTML = `
        <div style="margin-top: 16px; padding: 16px; background: #f0f9ff; border-left: 4px solid #0369a1; border-radius: 8px;">
          <h4 style="margin: 0 0 12px 0; color: #0369a1;">📎 Documents</h4>
          <div style="display: flex; flex-direction: column; gap: 12px;">
      `;

      if (bcSigne) {
        attachmentsHTML += `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px; background: white; border-radius: 8px; border: 1px solid #e0f2fe;">
            <div>
              <div style="font-weight: 600; color: #1E2A52;">✅ Bon de commande signé</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">${bcSigne.nom_fichier}</div>
            </div>
            <a href="/sae-colis/public/serve-file.php?file=${encodeURIComponent(bcSigne.chemin_fichier)}" target="_blank" class="btn btn-sm">
              👁️ Visualiser
            </a>
          </div>
        `;
      }

      if (bcOriginal) {
        attachmentsHTML += `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px; background: white; border-radius: 8px; border: 1px solid #e0f2fe;">
            <div>
              <div style="font-weight: 600; color: #1E2A52;">📄 Bon de commande original</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">${bcOriginal.nom_fichier}</div>
            </div>
            <a href="/sae-colis/public/serve-file.php?file=${encodeURIComponent(bcOriginal.chemin_fichier)}" target="_blank" class="btn btn-sm btn-ghost">
              👁️ Visualiser
            </a>
          </div>
        `;
      }

      attachmentsHTML += `
          </div>
        </div>
      `;
    }
  }

  const articlesHTML = '';
  const historiqueHTML = '';

  modalBody.innerHTML = `
    ${descriptionHTML}

    <div style="display: grid; gap: 12px; font-size: 14px;">
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">N° BC :</span>
        <span style="color: #1E2A52;"><strong>#BC-${bc.id}</strong></span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Demandeur :</span>
        <span style="color: #1E2A52;">${bc.demandeur_nom || '—'}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Département :</span>
        <span style="color: #1E2A52;">${bc.demandeur_departement || bc.departement || '—'}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Fournisseur :</span>
        <span style="color: #1E2A52;">${bc.fournisseur_nom || '—'}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Date commande :</span>
        <span style="color: #1E2A52;">${formatDateFR(bc.date_creation)}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Date validation SF :</span>
        <span style="color: #1E2A52;">${formatDateFR(bc.date_validation)}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Date signature :</span>
        <span style="color: #1E2A52;"><strong>${formatDateFR(bc.date_signature)}</strong></span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Signé par :</span>
        <span style="color: #1E2A52;">${bc.signe_par || 'Dr. Laurent Petit'}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Statut actuel :</span>
        <span style="color: #1E2A52;"><strong>${bc.statut}</strong></span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">Montant HT :</span>
        <span style="color: #1E2A52;">${formatEuro(parseFloat(bc.montant_ht || 0))}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span style="font-weight: 600; color: #64748b;">TVA :</span>
        <span style="color: #1E2A52;">${formatEuro(parseFloat(bc.montant_tva || 0))}</span>
      </div>
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 8px 0;">
        <span style="font-weight: 600; color: #64748b;">Montant TTC :</span>
        <span style="color: #1E2A52; font-size: 18px;"><strong>${formatEuro(parseFloat(bc.montant_ttc || 0))}</strong></span>
      </div>
    </div>

    ${attachmentsHTML}
    ${articlesHTML}
    ${historiqueHTML}
  `;
}

/* ========== EXPORT CSV ========== */
function exporterCSV() {
  if (bcFiltres.length === 0) {
    alert('Aucun BC à exporter');
    return;
  }

  const headers = ['N° BC', 'Demandeur', 'Département', 'Fournisseur', 'Montant TTC', 'Date signature', 'Délai signature (j)', 'Statut actuel'];
  const rows = bcFiltres.map(bc => {
    const dateValidation = new Date(bc.date_validation || bc.date_creation);
    const dateSignature = new Date(bc.date_signature);
    const delaiSignature = Math.ceil((dateSignature - dateValidation) / (1000 * 60 * 60 * 24));

    return [
      `#BC-${bc.id}`,
      bc.demandeur_nom || '—',
      bc.demandeur_departement || bc.departement || '—',
      bc.fournisseur_nom || '—',
      parseFloat(bc.montant_ttc || 0),
      formatDateFR(bc.date_signature),
      delaiSignature,
      bc.statut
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
  link.download = `historique_signatures_${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/* ========== FERMER MODAL ========== */
function fermerModal() {
  const modal = document.getElementById('modalDetails');
  if (modal) modal.setAttribute('hidden', '');
  bcSelectionne = null;
}

/* ========== CHARGER DONNÉES ========== */
async function chargerDonnees() {
  bcSignes = await getBCSignes();
  bcFiltres = [...bcSignes];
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

  // Gestion du modal
  const btnCloseModal = document.getElementById('btnCloseModal');
  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', fermerModal);
  }

  const btnFermer = document.getElementById('btnFermer');
  if (btnFermer) {
    btnFermer.addEventListener('click', fermerModal);
  }

  const modalOverlay = document.querySelector('#modalDetails .modal-overlay');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', fermerModal);
  }
});
