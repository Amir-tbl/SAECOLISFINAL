/* ================================================================
   SAE-Colis - Interface CRIT (Dashboard)
   Gestion de la réception et distribution des colis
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
  'bc_envoye': { class: 'b-grey', label: '⏳ En attente expédition' },
  'expediee': { class: 'b-blue', label: '📦 Expédiée' },
  'recue_iut': { class: 'b-green', label: '✓ Reçue IUT' },
  'livree': { class: 'b-green', label: '✓ Livrée' }
};

/* ========== CHARGEMENT DES STATS ========== */
async function loadStats() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Erreur chargement stats');

    const orders = data.orders || [];

    // Calculer les stats
    const enAttente = orders.filter(o => ['bc_envoye', 'expediee'].includes(o.statut)).length;
    const aDistribuer = orders.filter(o => o.statut === 'recue_iut').length;

    // Reçus aujourd'hui
    const today = new Date().toISOString().split('T')[0];
    const recusAujourdhui = orders.filter(o => {
      return o.date_reception_iut && o.date_reception_iut.startsWith(today);
    }).length;

    // Mise à jour du DOM
    const kpiEnAttente = document.getElementById('kpiEnAttente');
    const kpiRecusAujourdhui = document.getElementById('kpiRecusAujourdhui');
    const kpiADistribuer = document.getElementById('kpiADistribuer');

    if (kpiEnAttente) kpiEnAttente.textContent = enAttente;
    if (kpiRecusAujourdhui) kpiRecusAujourdhui.textContent = recusAujourdhui;
    if (kpiADistribuer) kpiADistribuer.textContent = aDistribuer;

    console.log('✅ Stats CRIT chargées:', { enAttente, recusAujourdhui, aDistribuer });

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

    const orders = data.orders || [];
    console.log('✅ Commandes CRIT chargées:', orders.length);

    // Filtrer les commandes pertinentes pour le CRIT (bc_envoye, expediee, recue_iut, livree)
    let relevantOrders = orders.filter(o => ['bc_envoye', 'expediee', 'recue_iut', 'livree'].includes(o.statut));

    if (relevantOrders.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="7" style="text-align:center; padding:40px;">
          <div style="font-size:48px; margin-bottom:12px;">📦</div>
          <div>Aucun colis en attente</div>
        </td></tr>
      `;
      return;
    }

    // Trier les commandes : en retard d'abord, puis les autres
    relevantOrders = relevantOrders.sort((a, b) => {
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

    tbody.innerHTML = relevantOrders.slice(0, 20).map(order => {
      const badge = STATUT_BADGE[order.statut] || { class: 'b-grey', label: order.statut };

      // Vérifier si la commande est en retard
      const estEnRetard = order.en_retard == 1 ||
                          (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                           order.date_livraison_estimee &&
                           new Date(order.date_livraison_estimee) < new Date());

      // Style pour les lignes en retard
      const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

      // Actions en fonction du statut
      let actions = '';

      if (order.statut === 'bc_envoye') {
        actions = `
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            <button class="btn btn-sm" onclick="marquerRecu(${order.id}, '${order.numero_commande}')" style="padding: 6px 12px; font-size: 13px; background: #f59e0b; color: white;">
              ✓ Marquer reçu
            </button>
            <button class="btn-ghost btn-sm" onclick="afficherDetailsColis(${order.id})">Détails</button>
          </div>
        `;
      } else if (order.statut === 'expediee') {
        actions = `
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            <button class="btn btn-sm" onclick="marquerRecu(${order.id}, '${order.numero_commande}')" style="padding: 6px 12px; font-size: 13px; background: #10b981; color: white;">
              ✓ Marquer reçu
            </button>
            <button class="btn-ghost btn-sm" onclick="afficherDetailsColis(${order.id})">Détails</button>
          </div>
        `;
      } else if (order.statut === 'recue_iut') {
        actions = `
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            <button class="btn btn-sm" onclick="marquerLivre(${order.id}, '${order.numero_commande}')" style="padding: 6px 12px; font-size: 13px; background: #3b82f6; color: white;">
              🚚 Marquer livré
            </button>
            <button class="btn-ghost btn-sm" onclick="afficherDetailsColis(${order.id})">Détails</button>
          </div>
        `;
      } else if (order.statut === 'livree') {
        actions = `
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            <span style="color: #10b981; font-weight: 600;">✓ Livré</span>
            <button class="btn-ghost btn-sm" onclick="afficherDetailsColis(${order.id})">Détails</button>
          </div>
        `;
      }

      return `
        <tr style="${rowStyle}">
          <td><strong>${order.numero_commande}</strong></td>
          <td>${order.fournisseur_nom || '—'}</td>
          <td>${order.demandeur_nom || '—'}</td>
          <td>${order.lieu_livraison || '—'}</td>
          <td>
            ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
          </td>
          <td><span class="badge ${badge.class}">${badge.label}</span></td>
          <td style="text-align:right; padding-right:16px;">
            ${actions}
          </td>
        </tr>
      `;
    }).join('');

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

/* ========== MARQUER COMME REÇU ========== */
window.marquerRecu = async function(orderId, numeroCommande) {
  if (!confirm(`Confirmer la réception du colis ${numeroCommande} ?`)) {
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=mark_received', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: orderId })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Colis ${numeroCommande} marqué comme reçu !`);
      loadStats();
      loadOrders();
    } else {
      throw new Error(data.error || 'Erreur inconnue');
    }
  } catch (error) {
    console.error('Erreur marquage reçu:', error);
    alert(`❌ Erreur lors du marquage:\n\n${error.message}`);
  }
};

/* ========== MARQUER COMME LIVRÉ ========== */
window.marquerLivre = async function(orderId, numeroCommande) {
  if (!confirm(`Confirmer la livraison du colis ${numeroCommande} ?`)) {
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=mark_delivered', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: orderId })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Colis ${numeroCommande} marqué comme livré !`);
      loadStats();
      loadOrders();
    } else {
      throw new Error(data.error || 'Erreur inconnue');
    }
  } catch (error) {
    console.error('Erreur marquage livré:', error);
    alert(`❌ Erreur lors du marquage:\n\n${error.message}`);
  }
};

/* ========== AFFICHER DÉTAILS COLIS ========== */
window.afficherDetailsColis = async function(orderId) {
  try {
    const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${orderId}`);
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Erreur chargement');

    const commande = data.order;
    const badge = STATUT_BADGE[commande.statut] || { class: 'b-grey', label: commande.statut };

    const modalDetailsContent = document.getElementById('modalDetailsContent');
    if (!modalDetailsContent) return;

    // Afficher uniquement les informations nécessaires pour le CRIT (pas de prix)
    modalDetailsContent.innerHTML = `
      <div style="display: grid; gap: 20px;">
        <div style="padding: 16px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); border-radius: 8px; color: white;">
          <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${commande.numero_commande}</div>
          <div style="opacity: 0.9;">Statut : ${badge.label}</div>
        </div>

        <div style="display: grid; gap: 12px;">
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DEMANDEUR</div>
            <div style="font-weight: 600; color: #1E2A52;">${commande.demandeur_nom || '—'}</div>
            ${commande.demandeur_departement ? `<div style="font-size: 13px; color: #64748b; margin-top: 4px;">Département : ${commande.demandeur_departement}</div>` : ''}
          </div>

          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">FOURNISSEUR</div>
            <div style="font-weight: 600; color: #1E2A52;">${commande.fournisseur_nom || '—'}</div>
          </div>

          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">📍 LIEU DE LIVRAISON</div>
            <div style="font-weight: 600; color: #1E2A52;">${commande.lieu_livraison || '—'}</div>
          </div>

          ${commande.description ? `
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DESCRIPTION</div>
            <div style="color: #1E2A52;">${commande.description}</div>
          </div>
          ` : ''}

          <div style="display: grid; grid-template-columns: ${commande.date_livraison ? '1fr 1fr' : '1fr'}; gap: 12px;">
            <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
              <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE COMMANDE</div>
              <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(commande.date_creation)}</div>
            </div>
            ${commande.date_livraison ? `
            <div style="padding: 12px; background: #f0fdf4; border-radius: 6px;">
              <div style="font-size: 12px; color: #16a34a; margin-bottom: 4px;">DATE LIVRAISON</div>
              <div style="font-weight: 600; color: #16a34a;">${formatDateFR(commande.date_livraison)} ✓</div>
            </div>
            ` : ''}
          </div>

          ${commande.date_reception_iut ? `
          <div style="padding: 12px; background: #f0fdf4; border-radius: 6px;">
            <div style="font-size: 12px; color: #16a34a; margin-bottom: 4px;">DATE RÉCEPTION IUT</div>
            <div style="font-weight: 600; color: #16a34a;">${formatDateFR(commande.date_reception_iut)} ✓</div>
          </div>
          ` : ''}

          ${commande.date_livraison_estimee ? `
          <div style="padding: 12px; background: #fef3c7; border-radius: 6px;">
            <div style="font-size: 12px; color: #92400e; margin-bottom: 4px;">DATE LIVRAISON ESTIMÉE</div>
            <div style="font-weight: 600; color: #92400e;">${formatDateFR(commande.date_livraison_estimee)}</div>
          </div>
          ` : ''}
        </div>
      </div>
    `;

    const modal = document.getElementById('modalDetailsColis');
    const modalTitle = document.getElementById('modalDetailsTitle');
    if (modalTitle) modalTitle.textContent = `Détails ${commande.numero_commande}`;
    if (modal) modal.hidden = false;

  } catch (error) {
    console.error('❌ Erreur chargement détails:', error);
    alert(`❌ Erreur:\n\n${error.message}`);
  }
};

/* ========== FERMER MODAL DÉTAILS ========== */
function fermerModalDetails() {
  const modal = document.getElementById('modalDetailsColis');
  if (modal) modal.hidden = true;
}

/* ========== INIT ========== */
ready(function() {
  console.log('🚀 Dashboard CRIT - Chargement...');

  loadStats();
  loadOrders();

  // Event listeners pour la modal détails
  const btnCloseModalDetails = document.getElementById('btnCloseModalDetails');
  const btnFermerDetails = document.getElementById('btnFermerDetails');
  const modalDetails = document.getElementById('modalDetailsColis');

  if (btnCloseModalDetails) btnCloseModalDetails.addEventListener('click', fermerModalDetails);
  if (btnFermerDetails) btnFermerDetails.addEventListener('click', fermerModalDetails);
  if (modalDetails) {
    modalDetails.addEventListener('click', (e) => {
      if (e.target === modalDetails || e.target.classList.contains('modal-overlay')) {
        fermerModalDetails();
      }
    });
  }

  console.log('✅ Dashboard CRIT chargé');
});
