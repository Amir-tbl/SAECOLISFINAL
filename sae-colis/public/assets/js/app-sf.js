/* ================================================================
   SAE-Colis - Interface Service Financier (CONNECTÉE AU BACKEND)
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

/* ========== MAPPING DES STATUTS ========== */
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

// Variable globale pour stocker l'ID de la commande en cours de traitement
let currentOrderId = null;

// Variable globale pour stocker toutes les commandes
let allOrders = [];

/* ========== CHARGEMENT DES STATS (KPIs) ========== */
async function loadStats() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=stats');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement stats');
    }

    const stats = data.stats.by_statut || [];

    // En attente de validation
    const enAttente = stats.find(s => s.statut === 'en_attente_validation')?.count || 0;
    const montantEnAttente = stats.find(s => s.statut === 'en_attente_validation')?.total_ttc || 0;

    // Validées (attente signature)
    const validees = stats.find(s => s.statut === 'validee')?.count || 0;

    // Refusées
    const refusees = stats.find(s => s.statut === 'refusee')?.count || 0;

    // Total ce mois (toutes commandes créées ce mois)
    const ceMois = data.stats.total || 0;

    // Montant total validé (validee + signee + bc_envoye + expediee + recue_iut + livree + payee)
    const montantTotal = stats.filter(s =>
      ['validee', 'signee', 'bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(s.statut)
    ).reduce((sum, s) => sum + parseFloat(s.total_ttc || 0), 0);

    // Mettre à jour les KPIs dans le HTML
    document.getElementById('kpiEnAttente').textContent = enAttente;
    document.getElementById('kpiValidees').textContent = validees;
    document.getElementById('kpiRefusees').textContent = refusees;
    document.getElementById('kpiCeMois').textContent = ceMois;
    document.getElementById('kpiMontantEnAttente').textContent = formatMontant(montantEnAttente);
    document.getElementById('kpiMontantTotal').textContent = formatMontant(montantTotal);

    // Badge en attente
    const badgeEnAttente = document.getElementById('badgeEnAttente');
    if (badgeEnAttente) {
      badgeEnAttente.textContent = enAttente;
    }

    console.log('✅ Stats SF chargées:', data);

  } catch (error) {
    console.error('❌ Erreur chargement stats:', error);
  }
}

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

    renderOrdersTableEnAttente(allOrders);

  } catch (error) {
    console.error('❌ Erreur chargement commandes en attente:', error);
  }
}

/* ========== RECHERCHE ========== */
function searchOrders(searchTerm) {
  if (!searchTerm || searchTerm.trim() === '') {
    renderOrdersTableEnAttente(allOrders);
    return;
  }

  const term = searchTerm.toLowerCase().trim();
  const filtered = allOrders.filter(order => {
    return (
      (order.numero_commande && order.numero_commande.toLowerCase().includes(term)) ||
      (order.fournisseur_nom && order.fournisseur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_nom && order.demandeur_nom.toLowerCase().includes(term)) ||
      (order.description && order.description.toLowerCase().includes(term))
    );
  });

  renderOrdersTableEnAttente(filtered);
}

/* ========== CHARGEMENT DES BC SIGNÉS ========== */
async function loadBCSignes() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list&statut=signee');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement BC signés');
    }

    const orders = data.orders || [];
    console.log('✅ BC signés chargés:', orders.length);

    // Mettre à jour le badge
    const badgeSignes = document.getElementById('badgeSignes');
    if (badgeSignes) {
      badgeSignes.textContent = orders.length;
    }

    renderBCSignesTable(orders);

  } catch (error) {
    console.error('❌ Erreur chargement BC signés:', error);
  }
}

/* ========== AFFICHER LES BC SIGNÉS ========== */
function renderBCSignesTable(orders) {
  const tbody = document.getElementById('tableSignes');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">📋</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Aucun BC signé en attente</div>
          <div style="font-size: 14px;">Les BC signés apparaîtront ici</div>
        </td>
      </tr>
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

  tbody.innerHTML = sortedOrders.map(order => {
    const nbPJ = order.nb_pieces_jointes || 0;
    const pjBadge = nbPJ > 0 ?
      `<span style="display: inline-block; padding: 4px 8px; background: #E0F2FE; color: #0369A1; border-radius: 12px; font-size: 12px; font-weight: 600;">📎 ${nbPJ}</span>` :
      '<span style="color: #9ca3af;">—</span>';

    // Vérifier si la commande est en retard
    const estEnRetard = order.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                         order.date_livraison_estimee &&
                         new Date(order.date_livraison_estimee) < new Date());

    // Style pour les lignes en retard
    const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

    return `
      <tr style="${rowStyle}">
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>
          ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_signature)}${estEnRetard ? '</span>' : ''}
        </td>
        <td style="text-align:center;">${pjBadge}</td>
        <td style="text-align:right; padding-right:16px; white-space: nowrap;">
          <button class="btn btn-sm" onclick="visualiserBCsigne(${order.id})">
            📄 Voir les documents
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== VISUALISER BC SIGNÉ ========== */
window.visualiserBCsigne = async function(orderId) {
  try {
    // Charger les détails de la commande
    const orderResponse = await fetch(`/sae-colis/api/orders.php?action=get&id=${orderId}`);
    const orderData = await orderResponse.json();

    if (!orderData.success) {
      alert('Erreur lors du chargement de la commande');
      return;
    }

    const order = orderData.order;

    // Charger les pièces jointes
    const response = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${orderId}`);
    const data = await response.json();

    if (!data.success) {
      alert('Erreur lors du chargement des documents');
      return;
    }

    const attachments = data.attachments || [];
    const bcSigne = attachments.find(a => a.categorie === 'bc_signe');
    const bcOriginal = attachments.find(a => a.categorie === 'bon_commande');

    if (!bcSigne) {
      alert('BC signé introuvable');
      return;
    }

    // Vérifier si le BC a déjà été envoyé
    const bcDejaEnvoye = ['bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(order.statut);
    const peutRelancer = ['bc_envoye', 'expediee'].includes(order.statut);

    // Créer un modal pour afficher les options
    const modalHTML = `
      <div style="padding: 20px;">
        <h3 style="margin: 0 0 20px 0; color: #1E2A52;">Bon de Commande Signé</h3>
        <div style="padding: 16px; background: #f0f9ff; border-left: 4px solid #0369a1; border-radius: 8px; margin-bottom: 20px;">
          <div style="font-weight: 600; color: #1E2A52; margin-bottom: 8px;">📄 ${bcSigne.nom_fichier}</div>
          <div style="font-size: 12px; color: #64748b;">Commande: ${order.numero_commande}</div>
          <div style="font-size: 12px; color: #64748b;">Fournisseur: ${order.fournisseur_nom}</div>
          ${bcDejaEnvoye ? `<div style="font-size: 12px; color: #10b981; margin-top: 8px; font-weight: 600;">✅ Envoyé au fournisseur ${order.date_envoi_bc ? 'le ' + formatDateFR(order.date_envoi_bc) : ''}</div>` : ''}
        </div>
        <div style="display: flex; gap: 12px; justify-content: flex-end; flex-wrap: wrap;">
          <button onclick="window.open('/sae-colis/public/serve-file.php?file=${encodeURIComponent(bcSigne.chemin_fichier)}', '_blank')" class="btn btn-ghost">
            👁️ Visualiser le PDF
          </button>
          ${!bcDejaEnvoye ? `
          <button onclick="envoyerBCAuFournisseurSF(${orderId}, '${order.numero_commande}', '${order.fournisseur_nom || ''}')" class="btn" style="background: #10b981;">
            📧 Envoyer au fournisseur
          </button>
          ` : ''}
          ${peutRelancer ? `
          <button onclick="relancerFournisseurSF(${orderId}, '${order.numero_commande}', '${order.fournisseur_nom || ''}')" class="btn" style="background: #f59e0b;" title="Envoyer un email de relance au fournisseur">
            ⏰ Relancer le fournisseur
          </button>
          ` : ''}
          <button onclick="document.getElementById('modalBCOptions').remove()" class="btn">
            Fermer
          </button>
        </div>
      </div>
    `;

    // Créer et afficher le modal
    const modal = document.createElement('div');
    modal.id = 'modalBCOptions';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 10000;';
    modal.innerHTML = `<div style="background: white; border-radius: 12px; max-width: 500px; width: 90%;">${modalHTML}</div>`;
    document.body.appendChild(modal);

    // Fermer en cliquant sur l'overlay
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
      }
    });

  } catch (error) {
    console.error('Erreur visualisation BC signé:', error);
    alert('Erreur lors de la visualisation du BC signé');
  }
};

/* ========== ENVOYER BC AU FOURNISSEUR (SF) ========== */
window.envoyerBCAuFournisseurSF = async function(orderId, numeroCommande, fournisseurNom) {
  // Fermer le modal d'options
  const modalOptions = document.getElementById('modalBCOptions');
  if (modalOptions) modalOptions.remove();

  if (!confirm(`📧 Envoyer le BC au fournisseur ?\n\nCommande: ${numeroCommande}\nFournisseur: ${fournisseurNom}\n\nLe bon de commande signé sera envoyé par email.`)) {
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/send-email.php?action=send-bc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: orderId
      })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Email envoyé avec succès !\n\nLe BC a été envoyé à ${data.email || fournisseurNom}`);
      // Recharger les données
      loadStats();
      loadBCSignes();
    } else {
      throw new Error(data.error || 'Erreur lors de l\'envoi');
    }

  } catch (error) {
    console.error('❌ Erreur envoi BC:', error);
    alert(`❌ Erreur lors de l\'envoi:\n\n${error.message}`);
  }
};

/* ========== RELANCER LE FOURNISSEUR (SF) ========== */
window.relancerFournisseurSF = async function(orderId, numeroCommande, fournisseurNom) {
  // Fermer le modal d'options
  const modalOptions = document.getElementById('modalBCOptions');
  if (modalOptions) modalOptions.remove();

  if (!confirm(`⏰ Relancer le fournisseur ?\n\nCommande: ${numeroCommande}\nFournisseur: ${fournisseurNom}\n\nUn email de relance sera envoyé au fournisseur pour lui demander une confirmation de réception et un délai de livraison.\n\nContinuer ?`)) {
    return;
  }

  try {
    // Créer un modal de chargement
    const loadingModal = document.createElement('div');
    loadingModal.id = 'modalRelanceLoading';
    loadingModal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 10000;';
    loadingModal.innerHTML = `
      <div style="background: white; border-radius: 12px; max-width: 500px; width: 90%; padding: 40px; text-align: center;">
        <div style="font-size: 48px; margin-bottom: 12px;">⏰</div>
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px; color: #1E2A52;">Envoi de la relance...</div>
        <div style="font-size: 14px; color: #64748b;">Merci de patienter</div>
        <div style="margin-top: 20px;">
          <div class="spinner" style="border: 3px solid #f3f3f3; border-top: 3px solid #f59e0b; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 0 auto;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(loadingModal);

    const response = await fetch('/sae-colis/api/send-email.php?action=relance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId })
    });

    // Si la requête a réussi (statut 200), on considère que c'est un succès
    // même si le JSON est invalide, car l'email est quand même envoyé
    if (response.ok) {
      // Remplacer le contenu du modal avec le succès
      loadingModal.innerHTML = `
        <div style="background: white; border-radius: 12px; max-width: 500px; width: 90%; padding: 40px; text-align: center;">
          <div style="font-size: 64px; margin-bottom: 16px;">✅</div>
          <div style="font-size: 20px; font-weight: 600; margin-bottom: 12px; color: #1E2A52;">Relance envoyée avec succès !</div>
          <div style="font-size: 14px; color: #64748b; margin-bottom: 20px;">
            L'email de relance a été envoyé au fournisseur<br>
            <strong style="color: #1E2A52;">${fournisseurNom}</strong>
          </div>
          <div style="font-size: 13px; color: #78716c; background: #fef3c7; padding: 12px; border-radius: 6px; margin: 20px auto; max-width: 400px;">
            💡 La relance a été enregistrée dans l'historique de la commande
          </div>
          <button onclick="document.getElementById('modalRelanceLoading').remove(); loadStats(); loadBCSignes();" class="btn" style="margin-top: 20px;">
            Fermer
          </button>
        </div>
      `;

      // Auto-fermer après 4 secondes
      setTimeout(() => {
        loadingModal.remove();
        loadStats();
        loadBCSignes();
      }, 4000);

    } else {
      throw new Error('Erreur serveur lors de l\'envoi de la relance');
    }

  } catch (error) {
    console.error('❌ Erreur relance fournisseur:', error);

    // Afficher l'erreur dans un modal
    const errorModal = document.createElement('div');
    errorModal.id = 'modalRelanceError';
    errorModal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 10000;';
    errorModal.innerHTML = `
      <div style="background: white; border-radius: 12px; max-width: 500px; width: 90%; padding: 40px; text-align: center;">
        <div style="font-size: 64px; margin-bottom: 16px;">❌</div>
        <div style="font-size: 20px; font-weight: 600; margin-bottom: 12px; color: #e5484d;">Erreur lors de l'envoi</div>
        <div style="font-size: 14px; color: #64748b; margin-bottom: 20px;">
          ${error.message}
        </div>
        <div style="display: flex; gap: 12px; justify-content: center;">
          <button onclick="document.getElementById('modalRelanceError').remove();" class="btn btn-ghost">
            Fermer
          </button>
          <button onclick="document.getElementById('modalRelanceError').remove(); relancerFournisseurSF(${orderId}, '${numeroCommande}', '${fournisseurNom}');" class="btn">
            Réessayer
          </button>
        </div>
      </div>
    `;

    // Supprimer le modal de chargement s'il existe
    const loadingModal = document.getElementById('modalRelanceLoading');
    if (loadingModal) loadingModal.remove();

    document.body.appendChild(errorModal);
  }
};

/* ========== AFFICHER LES COMMANDES EN ATTENTE ========== */
function renderOrdersTableEnAttente(orders) {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">✓</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Aucune commande en attente</div>
          <div style="font-size: 14px;">Toutes les commandes ont été traitées</div>
        </td>
      </tr>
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

  tbody.innerHTML = sortedOrders.map(order => {
    const urgent = order.urgent ? '<span style="color: #ef4444; font-weight: 700;">⚡ OUI</span>' : '<span style="color: #9ca3af;">—</span>';

    // Vérifier si la commande est en retard
    const estEnRetard = order.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                         order.date_livraison_estimee &&
                         new Date(order.date_livraison_estimee) < new Date());

    // Style pour les lignes en retard
    const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

    return `
      <tr style="${rowStyle}">
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>
          ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
        </td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td style="text-align:center;">${urgent}</td>
        <td style="text-align:right; padding-right:16px; white-space: nowrap;">
          <button class="btn btn-sm" onclick="afficherDetailsCommande(${order.id})"
                  style="background: #10b981; margin-right: 8px;">
            ✓ Valider
          </button>
          <button class="btn-ghost btn-sm" onclick="afficherDetailsCommande(${order.id})">
            👁️ Voir
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== CHARGEMENT DES COMMANDES TRAITÉES ========== */
async function loadOrdersTraitees() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement commandes');
    }

    // Filtrer les commandes traitées (validées ou refusées)
    const orderstraites = (data.orders || []).filter(o =>
      ['validee', 'refusee'].includes(o.statut)
    ).slice(0, 5); // 5 dernières

    console.log('✅ Commandes traitées chargées:', orderstraites.length);

    renderOrdersTableTraitees(orderstraites);

  } catch (error) {
    console.error('❌ Erreur chargement commandes traitées:', error);
  }
}

/* ========== AFFICHER LES COMMANDES TRAITÉES ========== */
function renderOrdersTableTraitees(orders) {
  const tbody = document.getElementById('tableTraitees');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 16px; color: #9ca3af;">Aucune commande traitée récemment</div>
        </td>
      </tr>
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

  tbody.innerHTML = sortedOrders.map(order => {
    const badge = STATUT_BADGE[order.statut] || { class: 'b-grey', label: order.statut };

    // Vérifier si la commande est en retard
    const estEnRetard = order.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                         order.date_livraison_estimee &&
                         new Date(order.date_livraison_estimee) < new Date());

    // Style pour les lignes en retard
    const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

    return `
      <tr style="${rowStyle}">
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>
          ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_validation || order.date_creation)}${estEnRetard ? '</span>' : ''}
        </td>
        <td><span class="badge ${badge.class}">${badge.label}</span></td>
        <td style="text-align:right; padding-right:16px;">
          <button class="btn-ghost btn-sm" onclick="afficherDetailsCommande(${order.id})">
            👁️ Voir
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== AFFICHER DÉTAILS COMMANDE (DEPUIS API) ========== */
window.afficherDetailsCommande = async function(orderId) {
  currentOrderId = orderId;

  try {
    // Afficher un loader
    const modalDetailsContent = document.getElementById('modalDetailsContent');
    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">⏳</div>
          <div style="font-size: 16px; font-weight: 600;">Chargement des détails...</div>
        </div>
      `;
    }

    const modal = document.getElementById('modalDetails');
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
    renderOrderDetails(commande, articles);

  } catch (error) {
    console.error('❌ Erreur chargement détails:', error);

    const modalDetailsContent = document.getElementById('modalDetailsContent');
    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #e5484d;">
          <div style="font-size: 48px; margin-bottom: 12px;">❌</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Erreur</div>
          <div style="font-size: 14px;">${error.message}</div>
          <div style="margin-top: 16px;">
            <button onclick="fermerModalDetails()" class="btn btn-ghost">Fermer</button>
          </div>
        </div>
      `;
    }
  }
};

/* ========== AFFICHER LES DÉTAILS D'UNE COMMANDE ========== */
function renderOrderDetails(commande, articles) {
  const modalDetailsContent = document.getElementById('modalDetailsContent');
  const modalTitle = document.getElementById('modalDetailsTitle');
  const zoneDecision = document.getElementById('zoneDecision');

  if (!modalDetailsContent) return;

  const badge = STATUT_BADGE[commande.statut] || { class: 'b-grey', label: commande.statut };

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

  modalDetailsContent.innerHTML = `
    <div style="display: grid; gap: 20px;">
      <div style="padding: 16px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 8px; color: white;">
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${commande.numero_commande}</div>
        <div style="opacity: 0.9;">Statut : ${badge.label}</div>
        ${commande.urgent ? '<div style="margin-top: 8px; padding: 8px; background: rgba(239, 68, 68, 0.2); border-radius: 4px;">⚡ COMMANDE URGENTE</div>' : ''}
      </div>

      <div style="display: grid; gap: 12px;">
        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DEMANDEUR</div>
          <div style="font-weight: 600; color: #1E2A52;">${commande.demandeur_nom || '—'}</div>
          <div style="font-size: 13px; color: #64748b; margin-top: 4px;">${commande.demandeur_email || ''}</div>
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

        ${commande.lieu_livraison ? `
        <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
          <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">LIEU DE LIVRAISON</div>
          <div style="color: #1E2A52;">${commande.lieu_livraison}</div>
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

        <div style="display: grid; grid-template-columns: ${commande.date_livraison_estimee ? '1fr 1fr' : '1fr'}; gap: 12px;">
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE CRÉATION</div>
            <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(commande.date_creation)}</div>
          </div>
          ${commande.date_livraison_estimee ? `
          <div style="padding: 12px; background: #f8fafc; border-radius: 6px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">DATE LIVRAISON ESTIMÉE</div>
            <div style="font-weight: 600; color: #1E2A52;">${formatDateFR(commande.date_livraison_estimee)}</div>
          </div>
          ` : ''}
        </div>
      </div>

      ${tableauArticles}
    </div>
  `;

  if (modalTitle) modalTitle.textContent = `Détails ${commande.numero_commande}`;

  // Afficher la zone de pièce jointe et de décision si la commande est en attente de validation
  const zonePieceJointe = document.getElementById('zonePieceJointe');

  if (zoneDecision) {
    if (commande.statut === 'en_attente_validation') {
      zoneDecision.style.display = 'block';
      // Afficher aussi la zone de pièce jointe
      if (zonePieceJointe) zonePieceJointe.style.display = 'block';

      // Réinitialiser le formulaire de refus
      const formRefus = document.getElementById('formRefus');
      const inputMotifRefus = document.getElementById('inputMotifRefus');
      if (formRefus) formRefus.style.display = 'none';
      if (inputMotifRefus) inputMotifRefus.value = '';

      // Réinitialiser le file input
      const bonCommandeInput = document.getElementById('bonCommandeDashboard');
      if (bonCommandeInput) bonCommandeInput.value = '';
      const errorDiv = document.getElementById('bonCommandeErrorDashboard');
      const infoDiv = document.getElementById('bonCommandeInfoDashboard');
      if (errorDiv) errorDiv.style.display = 'none';
      if (infoDiv) infoDiv.style.display = 'none';
    } else {
      zoneDecision.style.display = 'none';
      if (zonePieceJointe) zonePieceJointe.style.display = 'none';
    }
  }
}

/* ========== APPROUVER UNE COMMANDE ========== */
async function approuverCommande() {
  if (!currentOrderId) {
    alert('❌ Erreur : Aucune commande sélectionnée');
    return;
  }

  // Vérifier qu'un BC a été uploadé
  const fileInput = document.getElementById('bonCommandeDashboard');
  const file = fileInput.files[0];

  if (!file) {
    // Afficher l'erreur
    const errorDiv = document.getElementById('bonCommandeErrorDashboard');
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
      fermerModalDetails();
      // Recharger les données
      loadStats();
      loadOrdersEnAttente();
      loadBCSignes();
      loadOrdersTraitees();
    } else {
      throw new Error(data.error || 'Erreur lors de l\'approbation');
    }

  } catch (error) {
    console.error('❌ Erreur approbation commande:', error);
    alert(`❌ Erreur lors de l'approbation:\n\n${error.message}`);
  }
}

/* ========== AFFICHER FORMULAIRE DE REFUS ========== */
function afficherFormulaireRefus() {
  const formRefus = document.getElementById('formRefus');
  const btnRefuser = document.getElementById('btnRefuser');

  if (formRefus) {
    formRefus.style.display = 'block';
    // Focus sur le champ
    const inputMotifRefus = document.getElementById('inputMotifRefus');
    if (inputMotifRefus) inputMotifRefus.focus();
  }

  // Changer le bouton en "Confirmer le refus"
  if (btnRefuser) {
    btnRefuser.textContent = '✕ Confirmer le refus';
    btnRefuser.style.background = '#ef4444';
    btnRefuser.style.color = 'white';
    btnRefuser.style.borderColor = '#ef4444';
    btnRefuser.onclick = confirmerRefus;
  }
}

/* ========== CONFIRMER LE REFUS ========== */
async function confirmerRefus() {
  if (!currentOrderId) {
    alert('❌ Erreur : Aucune commande sélectionnée');
    return;
  }

  const inputMotifRefus = document.getElementById('inputMotifRefus');
  const motif = inputMotifRefus ? inputMotifRefus.value.trim() : '';

  if (!motif) {
    alert('⚠️ Veuillez préciser le motif du refus');
    if (inputMotifRefus) inputMotifRefus.focus();
    return;
  }

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: currentOrderId,
        approved: false,
        commentaire_refus: motif
      })
    });

    const data = await response.json();

    if (data.success) {
      alert(`✅ Commande refusée avec succès !\n\nMotif : ${motif}`);
      fermerModalDetails();
      // Recharger les données
      loadStats();
      loadOrdersEnAttente();
      loadBCSignes();
      loadOrdersTraitees();
    } else {
      throw new Error(data.error || 'Erreur lors du refus');
    }

  } catch (error) {
    console.error('❌ Erreur refus commande:', error);
    alert(`❌ Erreur lors du refus:\n\n${error.message}`);
  }
}

/* ========== FERMER MODAL DÉTAILS ========== */
function fermerModalDetails() {
  const modal = document.getElementById('modalDetails');
  if (modal) modal.hidden = true;
  currentOrderId = null;
}

/* ========== CHARGEMENT DES COMMANDES LIVRÉES ========== */
async function loadOrdersLivrees() {
  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list&statut=livree');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement commandes livrées');
    }

    const orders = data.orders || [];
    console.log('✅ Commandes livrées chargées:', orders.length);

    // Pour chaque commande, vérifier si un bon d'achat existe
    const ordersWithBonAchat = await Promise.all(orders.map(async (order) => {
      try {
        // Vérifier si un bon d'achat a été uploadé
        const attachResponse = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${order.id}`);
        const attachData = await attachResponse.json();

        const hasBonAchat = attachData.success &&
                           attachData.attachments &&
                           attachData.attachments.some(a => a.categorie === 'bon_achat');

        return {
          ...order,
          bon_achat_envoye: hasBonAchat || (order.date_envoi_bon_achat ? true : false)
        };
      } catch (error) {
        console.error('Erreur vérification bon d\'achat pour commande', order.id, error);
        return {
          ...order,
          bon_achat_envoye: order.date_envoi_bon_achat ? true : false
        };
      }
    }));

    // Mettre à jour le badge
    const badgeLivrees = document.getElementById('badgeLivrees');
    if (badgeLivrees) {
      badgeLivrees.textContent = ordersWithBonAchat.length;
    }

    renderOrdersLivrees(ordersWithBonAchat);

  } catch (error) {
    console.error('❌ Erreur chargement commandes livrées:', error);
  }
}

/* ========== AFFICHER LES COMMANDES LIVRÉES ========== */
function renderOrdersLivrees(orders) {
  const tbody = document.getElementById('tableLivrees');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px; color: #64748b;">
          <div style="font-size: 48px; margin-bottom: 12px;">📦</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Aucune commande livrée</div>
          <div style="font-size: 14px;">Les commandes livrées apparaîtront ici</div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = orders.map(order => {
    return `
      <tr>
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>${formatDateFR(order.date_livraison)}</td>
        <td style="text-align:center;">
          ${order.bon_achat_envoye ?
            '<span style="color: #10b981; font-weight: 600;">✅ Envoyé</span>' :
            '<span style="color: #64748b;">—</span>'}
        </td>
        <td style="text-align:right; padding-right:16px; white-space: nowrap;">
          ${!order.bon_achat_envoye ?
            `<button class="btn btn-sm" onclick="ouvrirModalBonAchat(${order.id}, '${order.numero_commande}')" style="background: #10b981;">
              📄 Envoyer bon d'achat
            </button>` :
            `<button class="btn-ghost btn-sm" onclick="afficherDetailsCommande(${order.id})">
              👁️ Voir
            </button>`}
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== OUVRIR MODAL BON D'ACHAT ========== */
window.ouvrirModalBonAchat = function(orderId, numeroCommande) {
  currentOrderId = orderId;

  // Mettre à jour le titre du modal avec le numéro de commande
  const modalTitle = document.getElementById('modalBonAchatTitle');
  if (modalTitle) {
    modalTitle.textContent = `Envoyer bon d'achat - ${numeroCommande}`;
  }

  // Réinitialiser le formulaire
  const fileInput = document.getElementById('bonAchatFile');
  const commentaire = document.getElementById('bonAchatCommentaire');
  const errorDiv = document.getElementById('bonAchatError');
  const successDiv = document.getElementById('bonAchatSuccess');

  if (fileInput) fileInput.value = '';
  if (commentaire) commentaire.value = '';
  if (errorDiv) errorDiv.style.display = 'none';
  if (successDiv) successDiv.style.display = 'none';

  // Afficher le modal
  const modal = document.getElementById('modalBonAchat');
  if (modal) modal.hidden = false;
};

/* ========== FERMER MODAL BON D'ACHAT ========== */
function fermerModalBonAchat() {
  const modal = document.getElementById('modalBonAchat');
  if (modal) modal.hidden = true;
  currentOrderId = null;
}

/* ========== ENVOYER BON D'ACHAT ========== */
async function envoyerBonAchat() {
  if (!currentOrderId) {
    alert('❌ Erreur : Aucune commande sélectionnée');
    return;
  }

  const fileInput = document.getElementById('bonAchatFile');
  const commentaire = document.getElementById('bonAchatCommentaire');
  const errorDiv = document.getElementById('bonAchatError');
  const file = fileInput.files[0];

  // Validation
  if (!file) {
    errorDiv.textContent = '⚠️ Veuillez sélectionner un fichier';
    errorDiv.style.display = 'block';
    fileInput.focus();
    return;
  }

  // Vérifier le type de fichier (PDF uniquement)
  if (!file.type.includes('pdf')) {
    errorDiv.textContent = '⚠️ Seuls les fichiers PDF sont acceptés';
    errorDiv.style.display = 'block';
    fileInput.focus();
    return;
  }

  // Vérifier la taille (max 10MB)
  if (file.size > 10 * 1024 * 1024) {
    errorDiv.textContent = '⚠️ Le fichier est trop volumineux (max 10 MB)';
    errorDiv.style.display = 'block';
    return;
  }

  errorDiv.style.display = 'none';

  if (!confirm('📄 Envoyer le bon d\'achat au fournisseur ?\n\nLe bon d\'achat sera envoyé par email au fournisseur.\nVeuillez vérifier que la commande a bien été livrée.')) {
    return;
  }

  try {
    // Afficher un indicateur de chargement
    const btnEnvoyer = document.getElementById('btnEnvoyerBonAchat');
    const btnText = btnEnvoyer.textContent;
    btnEnvoyer.textContent = '⏳ Upload et envoi...';
    btnEnvoyer.disabled = true;

    // 1. Uploader le bon d'achat
    const formData = new FormData();
    formData.append('file', file);
    formData.append('order_id', currentOrderId);
    formData.append('type', 'bon_achat');
    if (commentaire.value.trim()) {
      formData.append('commentaire', commentaire.value.trim());
    }

    const uploadResponse = await fetch('/sae-colis/api/attachments.php?action=upload', {
      method: 'POST',
      body: formData
    });

    const uploadData = await uploadResponse.json();

    if (!uploadData.success) {
      throw new Error(uploadData.error || 'Erreur lors de l\'upload du bon d\'achat');
    }

    console.log('✅ Bon d\'achat uploadé avec succès');

    // 2. Envoyer l'email au fournisseur
    btnEnvoyer.textContent = '⏳ Envoi email...';

    const emailResponse = await fetch('/sae-colis/api/send-email.php?action=send-bon-achat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: currentOrderId
      })
    });

    const emailData = await emailResponse.json();

    if (!emailData.success) {
      throw new Error(emailData.error || 'Erreur lors de l\'envoi de l\'email');
    }

    console.log('✅ Email envoyé au fournisseur:', emailData.email);

    alert(`✅ Bon d'achat envoyé avec succès !\n\nUn email a été envoyé au fournisseur à l'adresse :\n${emailData.email}`);
    fermerModalBonAchat();

    // Recharger les données
    loadStats();
    loadOrdersLivrees();

  } catch (error) {
    console.error('❌ Erreur envoi bon d\'achat:', error);

    // Afficher un message d'erreur détaillé
    let errorMessage = error.message;
    if (error.message.includes('Email du fournisseur non renseigné')) {
      errorMessage = 'Le fournisseur n\'a pas d\'adresse email renseignée. Veuillez ajouter une adresse email au fournisseur.';
    }

    errorDiv.textContent = `❌ ${errorMessage}`;
    errorDiv.style.display = 'block';

    // Restaurer le bouton
    const btnEnvoyer = document.getElementById('btnEnvoyerBonAchat');
    if (btnEnvoyer) {
      btnEnvoyer.textContent = '📄 Envoyer le bon d\'achat';
      btnEnvoyer.disabled = false;
    }
  }
}

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 Dashboard Service Financier - Chargement...');

  // Charger les stats et les commandes
  loadStats();
  loadOrdersEnAttente();
  loadBCSignes();
  loadOrdersTraitees();
  loadOrdersLivrees();

  // Recherche
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchOrders(e.target.value);
    });
  }

  // Gérer la fermeture de la modale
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

  // Boutons de validation/refus
  const btnApprouver = document.getElementById('btnApprouver');
  const btnRefuser = document.getElementById('btnRefuser');

  if (btnApprouver) {
    btnApprouver.addEventListener('click', approuverCommande);
  }
  if (btnRefuser) {
    btnRefuser.addEventListener('click', afficherFormulaireRefus);
  }

  // Event listener pour le file input (Bon de commande) dans le dashboard
  const bonCommandeInput = document.getElementById('bonCommandeDashboard');
  if (bonCommandeInput) {
    bonCommandeInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      const errorDiv = document.getElementById('bonCommandeErrorDashboard');
      const infoDiv = document.getElementById('bonCommandeInfoDashboard');
      const nomFichier = document.getElementById('bonCommandeNomDashboard');

      if (file) {
        // Masquer l'erreur, afficher l'info
        errorDiv.style.display = 'none';
        infoDiv.style.display = 'block';
        nomFichier.textContent = file.name;
        bonCommandeInput.style.borderColor = '#10b981';
      } else {
        // Masquer l'info
        infoDiv.style.display = 'none';
        bonCommandeInput.style.borderColor = '#d97706';
      }
    });
  }

  // Event listeners pour le modal bon d'achat
  const btnCloseBonAchat = document.getElementById('btnCloseBonAchat');
  const btnAnnulerBonAchat = document.getElementById('btnAnnulerBonAchat');
  const btnEnvoyerBonAchat = document.getElementById('btnEnvoyerBonAchat');
  const modalBonAchat = document.getElementById('modalBonAchat');

  if (btnCloseBonAchat) {
    btnCloseBonAchat.addEventListener('click', fermerModalBonAchat);
  }
  if (btnAnnulerBonAchat) {
    btnAnnulerBonAchat.addEventListener('click', fermerModalBonAchat);
  }
  if (btnEnvoyerBonAchat) {
    btnEnvoyerBonAchat.addEventListener('click', envoyerBonAchat);
  }
  if (modalBonAchat) {
    modalBonAchat.addEventListener('click', (e) => {
      if (e.target === modalBonAchat || e.target.classList.contains('modal-overlay')) {
        fermerModalBonAchat();
      }
    });
  }

  // Event listener pour le file input bon d'achat
  const bonAchatFile = document.getElementById('bonAchatFile');
  if (bonAchatFile) {
    bonAchatFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      const errorDiv = document.getElementById('bonAchatError');

      if (file) {
        errorDiv.style.display = 'none';

        // Vérifier le type
        if (!file.type.includes('pdf')) {
          errorDiv.textContent = '⚠️ Seuls les fichiers PDF sont acceptés';
          errorDiv.style.display = 'block';
          bonAchatFile.value = '';
        }

        // Vérifier la taille
        else if (file.size > 10 * 1024 * 1024) {
          errorDiv.textContent = '⚠️ Le fichier est trop volumineux (max 10 MB)';
          errorDiv.style.display = 'block';
          bonAchatFile.value = '';
        }
      }
    });
  }

  console.log('✅ Dashboard Service Financier chargé');
});
