/* ================================================================
   SAE-Colis - Page Validation SF (CONNECTÉE AU BACKEND)
   Chargement des vraies données depuis l'API uniquement
================================================================ */

const formatDateFR = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
};

const formatMontant = (montant) => {
  if (!montant && montant !== 0) return '—';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant);
};

const STATUT_BADGE = {
  'brouillon': { class: 'b-grey', label: 'Brouillon' },
  'en_attente_validation': { class: 'b-grey', label: 'En attente' },
  'validee': { class: 'b-blue', label: 'Validée' },
  'signee': { class: 'b-blue', label: 'Signée' },
  'bc_envoye': { class: 'b-blue', label: 'BC envoyé' },
  'expediee': { class: 'b-blue', label: 'En expédition' },
  'recue_iut': { class: 'b-blue', label: 'Reçue IUT' },
  'livree': { class: 'b-green', label: 'Livrée' },
  'payee': { class: 'b-green', label: 'Payée' },
  'refusee': { class: 'b-red', label: 'Refusée' }
};

let currentOrderId = null;
let allOrders = [];

/* ========== CHARGEMENT DES COMMANDES EN ATTENTE ========== */
async function loadOrdersEnAttente() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list&statut=en_attente_validation');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement commandes');
    }

    allOrders = data.orders || [];
    console.log('✅ Commandes en attente chargées:', allOrders.length);

    updateKPIs(allOrders);
    renderTable(allOrders);

  } catch (error) {
    console.error('❌ Erreur chargement commandes:', error);
  }
}

/* ========== MISE À JOUR DES KPIs ========== */
function updateKPIs(orders) {
  const total = orders.length;

  // Urgentes = plus de 5 jours d'attente
  const aujourdhui = new Date();
  const urgentes = orders.filter(order => {
    const dateCreation = new Date(order.date_creation);
    const joursAttente = Math.floor((aujourdhui - dateCreation) / (1000 * 60 * 60 * 24));
    return joursAttente > 5;
  }).length;

  const montantTotal = orders.reduce((sum, order) => sum + parseFloat(order.montant_ttc || 0), 0);

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiUrgent').textContent = urgentes;
  document.getElementById('kpiMontantTotal').textContent = formatMontant(montantTotal);
}

/* ========== AFFICHAGE DU TABLEAU ========== */
function renderTable(orders) {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">✓</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Aucune commande en attente</div>
          <div style="font-size: 14px;">Toutes les commandes ont été traitées</div>
        </td>
      </tr>
    `;
    return;
  }

  const aujourdhui = new Date();

  // Trier les commandes : en retard d'abord, puis par urgence (jours d'attente)
  const sortedOrders = [...orders].sort((a, b) => {
    const aEnRetard = a.en_retard == 1 ||
                      (!['livree', 'payee', 'refusee'].includes(a.statut) &&
                       a.date_livraison_estimee &&
                       new Date(a.date_livraison_estimee) < new Date());
    const bEnRetard = b.en_retard == 1 ||
                      (!['livree', 'payee', 'refusee'].includes(b.statut) &&
                       b.date_livraison_estimee &&
                       new Date(b.date_livraison_estimee) < new Date());

    // En retard d'abord
    if (aEnRetard && !bEnRetard) return -1;
    if (!aEnRetard && bEnRetard) return 1;

    // Sinon, trier par jours d'attente (plus urgent en premier)
    const aJours = Math.floor((aujourdhui - new Date(a.date_creation)) / (1000 * 60 * 60 * 24));
    const bJours = Math.floor((aujourdhui - new Date(b.date_creation)) / (1000 * 60 * 60 * 24));
    return bJours - aJours;
  });

  tbody.innerHTML = sortedOrders.map(order => {
    const dateCreation = new Date(order.date_creation);
    const joursAttente = Math.floor((aujourdhui - dateCreation) / (1000 * 60 * 60 * 24));
    const isUrgent = joursAttente > 5;
    const nbPJ = order.nb_pieces_jointes || 0;

    // Vérifier si la commande est en retard (prioritaire sur urgent)
    const estEnRetard = order.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                         order.date_livraison_estimee &&
                         new Date(order.date_livraison_estimee) < new Date());

    // Style pour les lignes : retard (rouge) prioritaire sur urgent (jaune)
    let rowStyle = '';
    if (estEnRetard) {
      rowStyle = 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;';
    } else if (isUrgent) {
      rowStyle = 'background: #fef3c7;';
    }

    return `
      <tr style="${rowStyle}">
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.demandeur_departement || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>
          ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
        </td>
        <td style="text-align:center; ${isUrgent ? 'color: #ef4444; font-weight: 700;' : ''}">${joursAttente} j</td>
        <td style="text-align:center;">
          <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPJ > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPJ > 0 ? '#1e40af' : '#9ca3af'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
            📎 ${nbPJ}
          </span>
        </td>
        <td style="text-align:right; padding-right:16px; white-space: nowrap;">
          <button class="btn btn-sm" onclick="ouvrirModalValidation(${order.id})" style="background: #10b981; margin-right: 8px;">
            ✓ Valider
          </button>
          <button class="btn-ghost btn-sm" onclick="ouvrirModalValidation(${order.id})">
            👁️ Voir
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== OUVRIR MODALE DE VALIDATION ========== */
async function ouvrirModalValidation(orderId) {
  currentOrderId = orderId;

  try {
    // Afficher un loader
    const modalCommandeDetails = document.getElementById('modalCommandeDetails');
    if (modalCommandeDetails) {
      modalCommandeDetails.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">⏳</div>
          <div style="font-size: 16px; font-weight: 600;">Chargement des détails...</div>
        </div>
      `;
    }

    const modal = document.getElementById('modalValidation');
    if (modal) modal.hidden = false;

    // Charger depuis l'API
    const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${orderId}`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Commande introuvable');
    }

    const commande = data.order;
    const articles = data.articles || [];

    // Afficher les détails
    renderOrderDetailsInModal(commande, articles);

  } catch (error) {
    console.error('❌ Erreur chargement détails:', error);

    const modalCommandeDetails = document.getElementById('modalCommandeDetails');
    if (modalCommandeDetails) {
      modalCommandeDetails.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #e5484d;">
          <div style="font-size: 48px; margin-bottom: 12px;">❌</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Erreur</div>
          <div style="font-size: 14px;">${error.message}</div>
        </div>
      `;
    }
  }
}

/* ========== AFFICHER DÉTAILS DANS LA MODALE ========== */
function renderOrderDetailsInModal(commande, articles) {
  const modalCommandeDetails = document.getElementById('modalCommandeDetails');
  const modalTitle = document.getElementById('modalTitle');

  if (!modalCommandeDetails) return;

  // Tableau des articles
  let tableauArticles = '';
  if (articles && articles.length > 0) {
    tableauArticles = `
      <div style="margin-top: 20px;">
        <h4 style="margin: 0 0 12px 0; color: #1E2A52; font-size: 16px;">Articles commandés</h4>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #f8fafc;">
              <th style="padding: 8px; text-align: left; font-size: 12px; color: #64748b; border-bottom: 2px solid #e2e8f0;">Article</th>
              <th style="padding: 8px; text-align: center; font-size: 12px; color: #64748b; border-bottom: 2px solid #e2e8f0;">Qté</th>
              <th style="padding: 8px; text-align: right; font-size: 12px; color: #64748b; border-bottom: 2px solid #e2e8f0;">Prix unit.</th>
              <th style="padding: 8px; text-align: right; font-size: 12px; color: #64748b; border-bottom: 2px solid #e2e8f0;">TVA</th>
              <th style="padding: 8px; text-align: right; font-size: 12px; color: #64748b; border-bottom: 2px solid #e2e8f0;">Total TTC</th>
            </tr>
          </thead>
          <tbody>
            ${articles.map(art => `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${art.designation}</td>
                <td style="padding: 8px; text-align: center; border-bottom: 1px solid #f1f5f9;">${art.quantite}</td>
                <td style="padding: 8px; text-align: right; border-bottom: 1px solid #f1f5f9;">${formatMontant(art.prix_unitaire)}</td>
                <td style="padding: 8px; text-align: center; border-bottom: 1px solid #f1f5f9;">${art.tva_taux}%</td>
                <td style="padding: 8px; text-align: right; border-bottom: 1px solid #f1f5f9; font-weight: 600;">${formatMontant(art.total_ttc)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  modalCommandeDetails.innerHTML = `
    <div style="padding: 16px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 8px; color: white; margin-bottom: 20px;">
      <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${commande.numero_commande}</div>
      <div style="opacity: 0.9;">En attente de validation</div>
      ${commande.urgent ? '<div style="margin-top: 8px; padding: 8px; background: rgba(239, 68, 68, 0.2); border-radius: 4px;">⚡ COMMANDE URGENTE</div>' : ''}
    </div>

    <div style="display: grid; gap: 12px;">
      <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
        <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DEMANDEUR</div>
        <div style="font-weight: 600; color: #1E2A52;">${commande.demandeur_nom || '—'}</div>
        <div style="font-size: 13px; color: #64748b; margin-top: 4px;">${commande.demandeur_departement || ''} • ${commande.demandeur_email || ''}</div>
      </div>

      <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
        <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">FOURNISSEUR</div>
        <div style="font-weight: 600; color: #1E2A52;">${commande.fournisseur_nom || '—'}</div>
        <div style="font-size: 13px; color: #64748b; margin-top: 4px;">
          ${commande.fournisseur_email || ''}
          ${commande.fournisseur_telephone ? ' • ' + commande.fournisseur_telephone : ''}
        </div>
      </div>

      ${commande.description ? `
      <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
        <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DESCRIPTION</div>
        <div style="color: #1E2A52;">${commande.description}</div>
      </div>
      ` : ''}

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">MONTANT HT</div>
          <div style="font-weight: 600; color: #1E2A52;">${formatMontant(commande.montant_ht)}</div>
        </div>
        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">TVA</div>
          <div style="font-weight: 600; color: #1E2A52;">${formatMontant(commande.montant_tva)}</div>
        </div>
        <div style="padding: 12px; background: #e0f2fe; border-radius: 6px;">
          <div style="font-size: 12px; color: #0369a1; margin-bottom: 4px;">MONTANT TTC</div>
          <div style="font-weight: 600; color: #0369a1; font-size: 18px;">${formatMontant(commande.montant_ttc)}</div>
        </div>
      </div>
    </div>

    ${tableauArticles}
  `;

  if (modalTitle) modalTitle.textContent = `Valider ${commande.numero_commande}`;
}

/* ========== VALIDER COMMANDE ========== */
async function validerCommande() {
  if (!currentOrderId) {
    alert('❌ Erreur : Aucune commande sélectionnée');
    return;
  }

  // Vérifier qu'un BC a été uploadé
  const fileInput = document.getElementById('bonCommande');
  const file = fileInput.files[0];

  if (!file) {
    // Afficher l'erreur
    const errorDiv = document.getElementById('bonCommandeError');
    errorDiv.style.display = 'block';
    fileInput.style.borderColor = '#EF4444';

    // Scroll vers l'input
    fileInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  if (!confirm('Voulez-vous vraiment approuver cette commande ?\n\nLe bon de commande sera envoyé au Directeur pour signature.')) {
    return;
  }

  try {
    // 1. Uploader le bon de commande
    const formData = new FormData();
    formData.append('file', file);
    formData.append('order_id', currentOrderId);
    formData.append('type', 'bc');

    const uploadResponse = await fetch('/sae-colis/api/attachments.php?action=upload', {
      method: 'POST',
      body: formData
    });

    const uploadData = await uploadResponse.json();

    if (!uploadData.success) {
      throw new Error(uploadData.error || 'Erreur lors de l\'upload du BC');
    }

    // 2. Valider la commande
    const response = await fetch('/sae-colis/api/orders.php?action=validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: currentOrderId,
        approved: true
      })
    });

    const data = await response.json();

    if (data.success) {
      alert('✅ Commande approuvée avec succès !\n\nLe bon de commande a été envoyé au Directeur pour signature.');
      fermerModal();
      // Recharger les données
      loadOrdersEnAttente();
    } else {
      throw new Error(data.error || 'Erreur lors de l\'approbation');
    }

  } catch (error) {
    console.error('❌ Erreur approbation commande:', error);
    alert(`❌ Erreur lors de l'approbation:\n\n${error.message}`);
  }
}

/* ========== REFUSER COMMANDE ========== */
async function refuserCommande() {
  if (!currentOrderId) {
    alert('❌ Erreur : Aucune commande sélectionnée');
    return;
  }

  const motif = prompt('Veuillez préciser le motif du refus:');

  if (!motif || motif.trim() === '') {
    alert('⚠️ Le motif du refus est obligatoire');
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: currentOrderId,
        approved: false,
        commentaire_refus: motif.trim()
      })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Commande refusée avec succès !\n\nMotif : ${motif}`);
      fermerModal();
      // Recharger les données
      loadOrdersEnAttente();
    } else {
      throw new Error(data.error || 'Erreur lors du refus');
    }

  } catch (error) {
    console.error('❌ Erreur refus commande:', error);
    alert(`❌ Erreur lors du refus:\n\n${error.message}`);
  }
}

/* ========== FERMER MODALE ========== */
function fermerModal() {
  const modal = document.getElementById('modalValidation');
  if (modal) modal.hidden = true;
  currentOrderId = null;

  // Réinitialiser le file input
  const bonCommandeInput = document.getElementById('bonCommande');
  if (bonCommandeInput) {
    bonCommandeInput.value = '';
    bonCommandeInput.style.borderColor = '#ddd';
  }

  // Masquer les messages
  const errorDiv = document.getElementById('bonCommandeError');
  const infoDiv = document.getElementById('bonCommandeInfo');
  if (errorDiv) errorDiv.style.display = 'none';
  if (infoDiv) infoDiv.style.display = 'none';
}

/* ========== FILTRES ========== */
function applyFilters() {
  const filterDepartement = document.getElementById('filterDepartement').value.toLowerCase();
  const filterMontant = document.getElementById('filterMontant').value;
  const filterFournisseur = document.getElementById('filterFournisseur').value;

  let filtered = [...allOrders];

  if (filterDepartement) {
    filtered = filtered.filter(o => (o.demandeur_departement || '').toLowerCase().includes(filterDepartement));
  }

  if (filterMontant) {
    const [min, max] = filterMontant.includes('+') ? [2500, Infinity] : filterMontant.split('-').map(Number);
    filtered = filtered.filter(o => {
      const montant = parseFloat(o.montant_ttc || 0);
      return montant >= min && montant <= (max || Infinity);
    });
  }

  if (filterFournisseur) {
    filtered = filtered.filter(o => (o.fournisseur_nom || '').includes(filterFournisseur));
  }

  updateKPIs(filtered);
  renderTable(filtered);
}

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 Page Validation SF - Chargement...');

  // Charger les commandes
  loadOrdersEnAttente();

  // Gérer les boutons de la modale
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnAnnuler = document.getElementById('btnAnnuler');
  const btnValider = document.getElementById('btnValider');
  const btnRefuser = document.getElementById('btnRefuser');
  const modalValidation = document.getElementById('modalValidation');

  if (btnCloseModal) btnCloseModal.addEventListener('click', fermerModal);
  if (btnAnnuler) btnAnnuler.addEventListener('click', fermerModal);
  if (btnValider) btnValider.addEventListener('click', validerCommande);
  if (btnRefuser) btnRefuser.addEventListener('click', refuserCommande);

  // Event listener pour le file input (Bon de commande)
  const bonCommandeInput = document.getElementById('bonCommande');
  if (bonCommandeInput) {
    bonCommandeInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      const errorDiv = document.getElementById('bonCommandeError');
      const infoDiv = document.getElementById('bonCommandeInfo');
      const nomFichier = document.getElementById('bonCommandeNom');

      if (file) {
        // Masquer l'erreur, afficher l'info
        errorDiv.style.display = 'none';
        infoDiv.style.display = 'block';
        nomFichier.textContent = file.name;
        bonCommandeInput.style.borderColor = '#10b981';
      } else {
        // Masquer l'info
        infoDiv.style.display = 'none';
        bonCommandeInput.style.borderColor = '#ddd';
      }
    });
  }

  if (modalValidation) {
    modalValidation.addEventListener('click', (e) => {
      if (e.target === modalValidation || e.target.classList.contains('modal-overlay')) {
        fermerModal();
      }
    });
  }

  // Filtres
  const filterDepartement = document.getElementById('filterDepartement');
  const filterMontant = document.getElementById('filterMontant');
  const filterFournisseur = document.getElementById('filterFournisseur');
  const btnResetFilters = document.getElementById('btnResetFilters');

  if (filterDepartement) filterDepartement.addEventListener('change', applyFilters);
  if (filterMontant) filterMontant.addEventListener('change', applyFilters);
  if (filterFournisseur) filterFournisseur.addEventListener('change', applyFilters);

  if (btnResetFilters) {
    btnResetFilters.addEventListener('click', () => {
      if (filterDepartement) filterDepartement.value = '';
      if (filterMontant) filterMontant.value = '';
      if (filterFournisseur) filterFournisseur.value = '';
      renderTable(allOrders);
      updateKPIs(allOrders);
    });
  }

  console.log('✅ Page Validation SF chargée');
});
