/* ================================================================
   SAE-Colis - Interface Agent (Dashboard index.html)
   Chargement des vraies données depuis l'API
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
  'brouillon': { class: 'b-grey', label: '📝 Brouillon' },
  'en_attente_validation': { class: 'b-grey', label: '⏳ En attente' },
  'en_attente_signature': { class: 'b-grey', label: '✍️ En attente signature' },
  'validee': { class: 'b-blue', label: '✓ Validée' },
  'signee': { class: 'b-blue', label: '✓ Signée' },
  'bc_envoye': { class: 'b-blue', label: '📧 BC envoyé' },
  'expediee': { class: 'b-blue', label: '📦 Expédiée' },
  'recue_iut': { class: 'b-green', label: '✓ Reçue IUT' },
  'livree': { class: 'b-green', label: '✓ Livrée' },
  'payee': { class: 'b-green', label: '✓ Payée' },
  'refusee': { class: 'b-red', label: '✗ Refusée' }
};

// Variable globale pour stocker toutes les commandes
let allOrders = [];

/* ========== CHARGEMENT DES STATS ========== */
async function loadStats() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=stats');
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Erreur chargement stats');

    const stats = data.stats.by_statut || [];

    // Calcul des KPIs
    const enCours = stats.filter(s => ['bc_envoye', 'expediee'].includes(s.statut))
                         .reduce((sum, s) => sum + parseInt(s.count || 0), 0);
    const livrees = stats.filter(s => ['livree', 'payee'].includes(s.statut))
                         .reduce((sum, s) => sum + parseInt(s.count || 0), 0);
    const enAttente = stats.filter(s => ['en_attente_validation', 'validee', 'signee', 'en_attente_signature'].includes(s.statut))
                         .reduce((sum, s) => sum + parseInt(s.count || 0), 0);
    const enRetard = 0; // TODO: implémenter la logique de retard

    // Total des commandes
    const ceMois = data.stats.total || 0;

    // Montant total
    const montantTotal = data.stats.total_montant || 0;

    // Mise à jour du DOM
    const kpiEnCours = document.getElementById('kpiEnCours');
    const kpiLivrees = document.getElementById('kpiLivrees');
    const kpiRetard = document.getElementById('kpiRetard');
    const kpiEnAttente = document.getElementById('kpiEnAttente');
    const kpiCeMois = document.getElementById('kpiCeMois');
    const kpiTotal = document.getElementById('kpiTotal');

    if (kpiEnCours) kpiEnCours.textContent = enCours;
    if (kpiLivrees) kpiLivrees.textContent = livrees;
    if (kpiRetard) kpiRetard.textContent = enRetard;
    if (kpiEnAttente) kpiEnAttente.textContent = enAttente;
    if (kpiCeMois) kpiCeMois.textContent = ceMois;
    if (kpiTotal) kpiTotal.textContent = formatMontant(montantTotal);

    console.log('✅ Stats agent chargées:', { enCours, livrees, enRetard, enAttente, ceMois, montantTotal });

  } catch (error) {
    console.error('❌ Erreur chargement stats:', error);
  }
}

/* ========== CHARGEMENT DES COMMANDES ========== */
async function loadOrders() {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Erreur chargement commandes');

    allOrders = data.orders || [];
    console.log('✅ Commandes agent chargées:', allOrders.length);

    renderOrders(allOrders);

  } catch (error) {
    console.error('❌ Erreur chargement commandes:', error);
    tbody.innerHTML = `
      <tr><td colspan="7" style="text-align:center; padding:40px; color:#ef4444;">
        <div style="font-size:48px; margin-bottom:12px;">❌</div>
        <div>Erreur: ${error.message}</div>
        <div style="margin-top:16px;"><button onclick="location.reload()" class="btn">🔄 Réessayer</button></div>
      </td></tr>
    `;
  }
}

/* ========== AFFICHAGE DES COMMANDES ========== */
function renderOrders(orders) {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="7" style="text-align:center; padding:40px;">
        <div style="font-size:48px; margin-bottom:12px;">📦</div>
        <div>Aucune commande trouvée</div>
      </td></tr>
    `;
    return;
  }

  // Trier les commandes : en retard d'abord, puis les autres
  const sortedOrders = [...orders].sort((a, b) => {
    const aEnRetard = a.en_retard == 1 ||
                      (!['livree', 'payee', 'refusee'].includes(a.statut) &&
                       a.date_livraison_estimee &&
                       new Date(a.date_livraison_estimee) < new Date());
    const bEnRetard = b.en_retard == 1 ||
                      (!['livree', 'payee', 'refusee'].includes(b.statut) &&
                       b.date_livraison_estimee &&
                       new Date(b.date_livraison_estimee) < new Date());

    if (aEnRetard && !bEnRetard) return -1;
    if (!aEnRetard && bEnRetard) return 1;
    return 0;
  });

  tbody.innerHTML = sortedOrders.slice(0, 10).map(order => {
      const badge = STATUT_BADGE[order.statut] || { class: 'b-grey', label: order.statut };
      const nbPiecesJointes = order.nb_pieces_jointes || 0;

      // Vérifier si la commande est en retard
      const estEnRetard = order.en_retard == 1 ||
                          (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                           order.date_livraison_estimee &&
                           new Date(order.date_livraison_estimee) < new Date());

      // Style pour les lignes en retard
      const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

      // Actions en fonction du statut
      let actions = `<button class="btn-ghost btn-sm" onclick="afficherDetailsCommande(${order.id})">Détails</button>`;

      if (order.statut === 'brouillon') {
        actions = `
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            <button class="btn btn-sm" onclick="soumettreCommande(${order.id}, '${order.numero_commande}')" style="padding: 6px 12px; font-size: 13px; background: #10b981; color: white;">
              ✓ Soumettre
            </button>
            <button class="btn-ghost btn-sm" onclick="afficherDetailsCommande(${order.id})">Détails</button>
            <button class="btn-ghost btn-sm" onclick="supprimerCommande(${order.id}, '${order.numero_commande}')" style="color: #ef4444;">
              🗑️ Supprimer
            </button>
          </div>
        `;
      }

      return `
        <tr style="${rowStyle}">
          <td><strong>${order.numero_commande}</strong></td>
          <td>${order.fournisseur_nom || '—'}</td>
          <td>
            ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
          </td>
          <td>${formatMontant(order.montant_ttc)}</td>
          <td><span class="badge ${badge.class}">${badge.label}</span></td>
          <td style="text-align:center;">
            <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPiecesJointes > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPiecesJointes > 0 ? '#1e40af' : '#6b7280'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
              📎 ${nbPiecesJointes}
            </span>
          </td>
          <td style="text-align:right; padding-right:16px;">
            ${actions}
          </td>
        </tr>
      `;
    }).join('');
}

/* ========== RECHERCHE ========== */
function searchOrders(searchTerm) {
  if (!searchTerm || searchTerm.trim() === '') {
    renderOrders(allOrders);
    return;
  }

  const term = searchTerm.toLowerCase().trim();
  const filtered = allOrders.filter(order => {
    return (
      (order.numero_commande && order.numero_commande.toLowerCase().includes(term)) ||
      (order.fournisseur_nom && order.fournisseur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_nom && order.demandeur_nom.toLowerCase().includes(term)) ||
      (order.description && order.description.toLowerCase().includes(term)) ||
      (order.lieu_livraison && order.lieu_livraison.toLowerCase().includes(term))
    );
  });

  renderOrders(filtered);
}

/* ========== AFFICHER DÉTAILS COMMANDE ========== */
window.afficherDetailsCommande = async function(orderId) {
  if (!orderId) {
    alert('❌ ID commande requis');
    return;
  }

  try {
    const modalDetailsContent = document.getElementById('modalDetailsContent');
    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = `
        <div style="text-align:center; padding:40px;">
          <div style="font-size:48px; margin-bottom:12px;">⏳</div>
          <div>Chargement...</div>
        </div>
      `;
    }

    const modal = document.getElementById('modalDetails');
    if (modal) modal.hidden = false;

    const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${orderId}`);
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Commande introuvable');

    const commande = data.order;
    const articles = data.articles || [];

    await renderOrderDetails(commande, articles);

  } catch (error) {
    console.error('❌ Erreur:', error);
    const modalDetailsContent = document.getElementById('modalDetailsContent');
    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = `
        <div style="text-align:center; padding:40px; color:#ef4444;">
          <div style="font-size:48px; margin-bottom:12px;">❌</div>
          <div>${error.message}</div>
          <div style="margin-top:16px;"><button onclick="fermerModalDetails()" class="btn">Fermer</button></div>
        </div>
      `;
    }
  }
};

/* ========== RENDER DÉTAILS ========== */
async function renderOrderDetails(commande, articles) {
  const modalDetailsContent = document.getElementById('modalDetailsContent');
  const modalTitle = document.getElementById('modalDetailsTitle');
  if (!modalDetailsContent) return;

  const badge = STATUT_BADGE[commande.statut] || { class: 'b-grey', label: commande.statut };

  // Charger les pièces jointes
  let bcSigne = null;
  try {
    const attachResponse = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${commande.id}`);
    const attachData = await attachResponse.json();
    if (attachData.success) {
      const attachments = attachData.attachments || [];
      bcSigne = attachments.find(a => a.categorie === 'bc_signe');
    }
  } catch (e) {
    console.error('Erreur chargement pièces jointes:', e);
  }

  // Articles
  let tableauArticles = '';
  if (articles.length > 0) {
    tableauArticles = `
      <div style="margin-top:20px;">
        <h4 style="margin:0 0 12px 0; color:#1E2A52;">Articles commandés</h4>
        <table style="width:100%; border-collapse:collapse;">
          <thead>
            <tr style="background:#f8fafc;">
              <th style="padding:8px; text-align:left; font-size:12px; color:#64748b;">Article</th>
              <th style="padding:8px; text-align:center; font-size:12px; color:#64748b;">Qté</th>
              <th style="padding:8px; text-align:right; font-size:12px; color:#64748b;">Prix unit.</th>
              <th style="padding:8px; text-align:right; font-size:12px; color:#64748b;">Total TTC</th>
            </tr>
          </thead>
          <tbody>
            ${articles.map(art => `
              <tr>
                <td style="padding:8px; border-bottom:1px solid #f1f5f9;">${art.designation}</td>
                <td style="padding:8px; text-align:center; border-bottom:1px solid #f1f5f9;">${art.quantite}</td>
                <td style="padding:8px; text-align:right; border-bottom:1px solid #f1f5f9;">${formatMontant(art.prix_unitaire)}</td>
                <td style="padding:8px; text-align:right; border-bottom:1px solid #f1f5f9; font-weight:600;">${formatMontant(art.total_ttc)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // Documents
  let documentsHTML = '';
  const bcDejaEnvoye = ['bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(commande.statut);
  const peutRelancer = ['bc_envoye', 'expediee'].includes(commande.statut);

  if (bcSigne) {
    documentsHTML += `
      <div style="margin-top:20px; padding:16px; background:#f0fdf4; border-radius:8px; border:2px solid #86efac;">
        <h4 style="color:#166534; margin:0 0 12px 0;">✅ Bon de commande signé</h4>
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
          <div>
            <div style="font-weight:600;">${bcSigne.nom_fichier}</div>
            <div style="font-size:12px; color:#64748b;">Signé le ${formatDateFR(bcSigne.date_ajout)}</div>
            ${bcDejaEnvoye ? `<div style="font-size:11px; color:#10b981; margin-top:4px; font-weight:600;">📧 Envoyé au fournisseur</div>` : ''}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="/sae-colis/public/serve-file.php?file=${encodeURIComponent(bcSigne.chemin_fichier)}" target="_blank" class="btn btn-sm btn-ghost">👁️ Visualiser</a>
            ${!bcDejaEnvoye ? `<button onclick="envoyerBCAuFournisseur(${commande.id}, '${commande.numero_commande}', '${commande.fournisseur_nom || ''}')" class="btn btn-sm" style="background:#10b981;">📧 Envoyer</button>` : ''}
            ${peutRelancer ? `<button onclick="relancerFournisseur(${commande.id}, '${commande.numero_commande}', '${commande.fournisseur_nom || ''}')" class="btn btn-sm" style="background:#f59e0b;">⏰ Relancer</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  modalDetailsContent.innerHTML = `
    <div style="display:grid; gap:20px;">
      <div style="padding:16px; background:linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); border-radius:8px; color:white;">
        <div style="font-size:18px; font-weight:600; margin-bottom:4px;">${commande.numero_commande}</div>
        <div style="opacity:0.9;">Statut : ${badge.label}</div>
      </div>

      <div style="display:grid; gap:12px;">
        <div style="padding:12px; background:#f8fafc; border-radius:6px;">
          <div style="font-size:12px; color:#64748b; margin-bottom:4px;">DEMANDEUR</div>
          <div style="font-weight:600; color:#1E2A52;">${commande.demandeur_nom || '—'}</div>
          <div style="font-size:13px; color:#64748b; margin-top:4px;">${commande.demandeur_email || ''}</div>
        </div>

        <div style="padding:12px; background:#f8fafc; border-radius:6px;">
          <div style="font-size:12px; color:#64748b; margin-bottom:4px;">FOURNISSEUR</div>
          <div style="font-weight:600; color:#1E2A52;">${commande.fournisseur_nom || '—'}</div>
          <div style="font-size:13px; color:#64748b; margin-top:4px;">${commande.fournisseur_email || ''} ${commande.fournisseur_telephone ? '• ' + commande.fournisseur_telephone : ''}</div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px;">
          <div style="padding:12px; background:#f8fafc; border-radius:6px;">
            <div style="font-size:12px; color:#64748b; margin-bottom:4px;">MONTANT HT</div>
            <div style="font-weight:600;">${formatMontant(commande.montant_ht)}</div>
          </div>
          <div style="padding:12px; background:#f8fafc; border-radius:6px;">
            <div style="font-size:12px; color:#64748b; margin-bottom:4px;">TVA</div>
            <div style="font-weight:600;">${formatMontant(commande.montant_tva)}</div>
          </div>
          <div style="padding:12px; background:#e0f2fe; border-radius:6px;">
            <div style="font-size:12px; color:#0369a1; margin-bottom:4px;">TOTAL TTC</div>
            <div style="font-weight:600; color:#0369a1; font-size:18px;">${formatMontant(commande.montant_ttc)}</div>
          </div>
        </div>
      </div>

      ${tableauArticles}
      ${documentsHTML}
    </div>
  `;

  if (modalTitle) modalTitle.textContent = `Détails ${commande.numero_commande}`;
}

/* ========== ENVOYER BC AU FOURNISSEUR ========== */
window.envoyerBCAuFournisseur = async function(orderId, numeroCommande, fournisseurNom) {
  if (!confirm(`📧 Envoyer le BC au fournisseur ?\n\nCommande: ${numeroCommande}\nFournisseur: ${fournisseurNom}`)) return;

  try {
    const response = await fetch('/sae-colis/api/send-email.php?action=send-bc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Email envoyé avec succès !`);
      location.reload();
    } else {
      throw new Error(data.error || 'Erreur lors de l\'envoi');
    }
  } catch (error) {
    console.error('❌ Erreur:', error);
    alert(`❌ Erreur:\n\n${error.message}`);
  }
};

/* ========== SOUMETTRE COMMANDE ========== */
window.soumettreCommande = async function(orderId, numeroCommande) {
  if (!confirm(`Voulez-vous soumettre la commande ${numeroCommande} pour validation ?\n\nUne fois soumise, vous ne pourrez plus la modifier ni la supprimer.`)) {
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: orderId })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Commande ${numeroCommande} soumise avec succès !\n\nElle a été envoyée au Service Financier pour validation.`);
      loadStats();
      loadOrders();
    } else {
      throw new Error(data.error || 'Erreur inconnue');
    }
  } catch (error) {
    console.error('Erreur soumission:', error);
    alert(`❌ Erreur lors de la soumission:\n\n${error.message}`);
  }
};

/* ========== SUPPRIMER COMMANDE ========== */
window.supprimerCommande = async function(orderId, numeroCommande) {
  if (!confirm(`⚠️ ATTENTION !\n\nVoulez-vous vraiment supprimer la commande ${numeroCommande} ?\n\nCette action est irréversible.`)) {
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: orderId })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Commande ${numeroCommande} supprimée avec succès.`);
      loadStats();
      loadOrders();
    } else {
      throw new Error(data.error || 'Erreur inconnue');
    }
  } catch (error) {
    console.error('Erreur suppression:', error);
    alert(`❌ Erreur lors de la suppression:\n\n${error.message}`);
  }
};

/* ========== FERMER MODAL ========== */
function fermerModalDetails() {
  const modal = document.getElementById('modalDetails');
  if (modal) modal.hidden = true;
}

/* ========== INIT ========== */
ready(function() {
  console.log('🚀 Dashboard Agent - Chargement...');

  loadStats();
  loadOrders();

  // Recherche
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchOrders(e.target.value);
    });
  }

  const btnCloseModalDetails = document.getElementById('btnCloseModalDetails');
  const btnFermerDetails = document.getElementById('btnFermerDetails');
  const modalDetails = document.getElementById('modalDetails');

  if (btnCloseModalDetails) btnCloseModalDetails.addEventListener('click', fermerModalDetails);
  if (btnFermerDetails) btnFermerDetails.addEventListener('click', fermerModalDetails);
  if (modalDetails) {
    modalDetails.addEventListener('click', (e) => {
      if (e.target === modalDetails || e.target.classList.contains('modal-overlay')) {
        fermerModalDetails();
      }
    });
  }

  console.log('✅ Dashboard Agent chargé');
});
