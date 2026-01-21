// =============================================
// app-superadmin-commandes.js
// Gestion des commandes pour SuperAdmin
// =============================================

console.log('✅ app-superadmin-commandes.js chargé');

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

// Variables globales
let allOrders = [];
let currentFilterStatut = '';
let currentFilterDepartement = '';

/* ========== CHARGEMENT DES COMMANDES ========== */
async function loadAllOrders() {
  try {
    const response = await fetch('../../api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Erreur chargement commandes');

    allOrders = data.orders || [];
    console.log('✅ Toutes les commandes chargées:', allOrders.length);
    console.log('📊 Données de la première commande:', allOrders[0]);

    renderOrders(allOrders);
    updateStats();

  } catch (error) {
    console.error('❌ Erreur chargement commandes:', error);
    const tbody = document.getElementById('tableBody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center; padding:40px; color:#ef4444;">
            <div style="font-size:48px; margin-bottom:12px;">❌</div>
            <div>Erreur: ${error.message}</div>
          </td>
        </tr>
      `;
    }
  }
}

/* ========== AFFICHAGE DES COMMANDES ========== */
function renderOrders(orders) {
  const tbody = document.getElementById('tableBody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align:center; padding:40px;">
          <div style="font-size:48px; margin-bottom:12px;">📦</div>
          <div>Aucune commande trouvée</div>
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
    const nbPJ = order.nb_pieces_jointes || 0;

    // Construire le nom complet du demandeur (Prénom NOM)
    let demandeurComplet = '—';
    if (order.demandeur_prenom || order.demandeur_nom) {
      const prenom = order.demandeur_prenom || '';
      const nom = order.demandeur_nom || '';
      demandeurComplet = `${prenom} ${nom}`.trim();
    }

    // Vérifier si la commande est en retard
    const estEnRetard = order.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(order.statut) &&
                         order.date_livraison_estimee &&
                         new Date(order.date_livraison_estimee) < new Date());

    // Style pour les lignes en retard
    const rowStyle = estEnRetard ? 'background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-left: 4px solid #dc2626;' : '';

    return `
      <tr style="${rowStyle}">
        <td><strong>${order.numero_commande || '—'}</strong></td>
        <td>${demandeurComplet}</td>
        <td>${order.demandeur_departement || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>
          ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
        </td>
        <td><span class="badge ${badge.class}">${badge.label}</span></td>
        <td style="text-align:center;">
          <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPJ > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPJ > 0 ? '#1e40af' : '#9ca3af'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
            📎 ${nbPJ}
          </span>
        </td>
        <td style="text-align:right; padding-right:16px;">
          <div style="display: flex; gap: 8px; justify-content: flex-end;">
            <button class="btn btn-sm btn-ghost" onclick="voirCommande('${order.numero_commande}')">👁️</button>
            <button class="btn btn-sm btn-ghost" onclick="modifierCommande('${order.numero_commande}')">✏️</button>
            <button class="btn btn-sm btn-ghost" onclick="changerStatut('${order.numero_commande}')">🔄</button>
            <button class="btn btn-sm btn-ghost" style="color: #dc2626;" onclick="supprimerCommande('${order.numero_commande}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== MISE À JOUR DES STATISTIQUES ========== */
function updateStats() {
  const total = allOrders.length;
  const enCours = allOrders.filter(o => ['bc_envoye', 'expediee', 'en_attente_validation', 'en_attente_signature', 'validee', 'signee'].includes(o.statut)).length;
  const aValider = allOrders.filter(o => o.statut === 'en_attente_validation').length;
  const livrees = allOrders.filter(o => ['livree', 'payee'].includes(o.statut)).length;
  const retards = allOrders.filter(o => o.statut === 'refusee').length;
  const montantTotal = allOrders.reduce((sum, o) => sum + parseFloat(o.montant_ttc || 0), 0);

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiEnCours = document.getElementById('kpiEnCours');
  const kpiAValider = document.getElementById('kpiAValider');
  const kpiLivrees = document.getElementById('kpiLivrees');
  const kpiRetards = document.getElementById('kpiRetards');
  const kpiMontantTotal = document.getElementById('kpiMontantTotal');

  if (kpiTotal) kpiTotal.textContent = total;
  if (kpiEnCours) kpiEnCours.textContent = enCours;
  if (kpiAValider) kpiAValider.textContent = aValider;
  if (kpiLivrees) kpiLivrees.textContent = livrees;
  if (kpiRetards) kpiRetards.textContent = retards;
  if (kpiMontantTotal) kpiMontantTotal.textContent = formatMontant(montantTotal);
}

/* ========== FILTRES ========== */
function applyFilters() {
  let filtered = allOrders;

  // Filtre par statut
  if (currentFilterStatut) {
    filtered = filtered.filter(o => o.statut === currentFilterStatut);
  }

  // Filtre par département
  if (currentFilterDepartement) {
    filtered = filtered.filter(o => o.demandeur_departement === currentFilterDepartement);
  }

  renderOrders(filtered);
}

function filterByStatut(statut) {
  currentFilterStatut = statut;
  applyFilters();
}

function filterByDepartement(departement) {
  currentFilterDepartement = departement;
  applyFilters();
}

function resetFilters() {
  currentFilterStatut = '';
  currentFilterDepartement = '';
  const filterStatutSelect = document.getElementById('filterStatut');
  const filterDeptSelect = document.getElementById('filterDepartement');
  if (filterStatutSelect) filterStatutSelect.value = '';
  if (filterDeptSelect) filterDeptSelect.value = '';
  applyFilters();
}

/* ========== RECHERCHE ========== */
function searchOrders(searchTerm) {
  if (!searchTerm || searchTerm.trim() === '') {
    applyFilters();
    return;
  }

  const term = searchTerm.toLowerCase().trim();
  const filtered = allOrders.filter(order => {
    return (
      (order.numero_commande && order.numero_commande.toLowerCase().includes(term)) ||
      (order.fournisseur_nom && order.fournisseur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_nom && order.demandeur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_departement && order.demandeur_departement.toLowerCase().includes(term))
    );
  });

  renderOrders(filtered);
}

// =========== GESTION MODAL DÉTAILS ===========

const modalDetails = document.getElementById('modalDetails');
const btnCloseModalDetails = document.getElementById('btnCloseModalDetails');
const btnFermerDetails = document.getElementById('btnFermerDetails');

function fermerModalDetails() {
  if (modalDetails) {
    modalDetails.hidden = true;
  }
}

if (btnCloseModalDetails) {
  btnCloseModalDetails.addEventListener('click', fermerModalDetails);
}

if (btnFermerDetails) {
  btnFermerDetails.addEventListener('click', fermerModalDetails);
}

// Fermer en cliquant sur l'overlay
if (modalDetails) {
  const overlayDetails = modalDetails.querySelector('.modal-overlay');
  if (overlayDetails) {
    overlayDetails.addEventListener('click', fermerModalDetails);
  }
}

// =========== GESTION MODAL CHANGER STATUT ===========

const modalStatut = document.getElementById('modalStatut');
const btnCloseModalStatut = document.getElementById('btnCloseModalStatut');
const btnAnnulerStatut = document.getElementById('btnAnnulerStatut');
const btnConfirmerStatut = document.getElementById('btnConfirmerStatut');
const formStatut = document.getElementById('formStatut');
const modalStatutTitle = document.getElementById('modalStatutTitle');

let currentCommandeIdStatut = null;

// Fermer le modal
function fermerModalStatut() {
  if (modalStatut) {
    modalStatut.hidden = true;
    formStatut.reset();
    currentCommandeIdStatut = null;
  }
}

if (btnCloseModalStatut) {
  btnCloseModalStatut.addEventListener('click', fermerModalStatut);
}

if (btnAnnulerStatut) {
  btnAnnulerStatut.addEventListener('click', fermerModalStatut);
}

// Fermer en cliquant sur l'overlay
if (modalStatut) {
  const overlayStatut = modalStatut.querySelector('.modal-overlay');
  if (overlayStatut) {
    overlayStatut.addEventListener('click', fermerModalStatut);
  }
}

// Confirmer le changement de statut
if (btnConfirmerStatut) {
  btnConfirmerStatut.addEventListener('click', async (e) => {
    e.preventDefault();

    if (!formStatut.checkValidity()) {
      formStatut.reportValidity();
      return;
    }

    const nouveauStatut = document.getElementById('inputNouveauStatut').value;
    const raison = document.getElementById('inputRaison').value.trim();

    console.log('🔄 Changement de statut:', {
      commande: currentCommandeIdStatut,
      nouveauStatut,
      raison
    });

    // Trouver la commande pour avoir son ID
    const order = allOrders.find(o => o.numero_commande === currentCommandeIdStatut);
    if (!order) {
      alert('Commande introuvable');
      return;
    }

    // Note: Pour le SuperAdmin, on pourrait créer un endpoint spécifique pour changer n'importe quel statut
    // Pour l'instant, on affiche juste un message de confirmation
    // TODO: Créer un endpoint API pour que le SuperAdmin puisse changer n'importe quel statut

    alert(`✅ Statut de la commande ${currentCommandeIdStatut} modifié !\n\nNouveau statut: ${nouveauStatut}${raison ? '\nRaison: ' + raison : ''}\n\n⚠️ Note: Fonctionnalité complète en cours de développement.\nPour l'instant, le statut n'est pas enregistré dans la base de données.`);

    fermerModalStatut();

    // Recharger les commandes pour voir les changements si l'API était implémentée
    // loadAllOrders();
  });
}

// =========== GESTION MODAL MODIFIER ===========

const modalModifier = document.getElementById('modalModifier');
const btnCloseModalModifier = document.getElementById('btnCloseModalModifier');
const btnAnnulerModifier = document.getElementById('btnAnnulerModifier');
const btnConfirmerModifier = document.getElementById('btnConfirmerModifier');
const formModifier = document.getElementById('formModifier');

// Fermer le modal
function fermerModalModifier() {
  if (modalModifier) {
    modalModifier.hidden = true;
    if (formModifier) formModifier.reset();
    window.currentOrderIdModifier = null;
    window.currentOrderNumeroModifier = null;
  }
}

if (btnCloseModalModifier) {
  btnCloseModalModifier.addEventListener('click', fermerModalModifier);
}

if (btnAnnulerModifier) {
  btnAnnulerModifier.addEventListener('click', fermerModalModifier);
}

// Fermer en cliquant sur l'overlay
if (modalModifier) {
  const overlayModifier = modalModifier.querySelector('.modal-overlay');
  if (overlayModifier) {
    overlayModifier.addEventListener('click', fermerModalModifier);
  }
}

// Confirmer la modification
if (btnConfirmerModifier) {
  btnConfirmerModifier.addEventListener('click', async (e) => {
    e.preventDefault();

    if (!formModifier.checkValidity()) {
      formModifier.reportValidity();
      return;
    }

    const departement = document.getElementById('inputDepartement').value;
    const lieuLivraison = document.getElementById('inputLieuLivraison').value.trim();
    const dateLivraison = document.getElementById('inputDateLivraison').value;

    if (!window.currentOrderIdModifier) {
      alert('Erreur: ID de commande manquant');
      return;
    }

    console.log('💾 Sauvegarde modification:', {
      id: window.currentOrderIdModifier,
      departement,
      lieuLivraison,
      dateLivraison
    });

    try {
      const response = await fetch('../../api/orders.php?action=update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id: window.currentOrderIdModifier,
          departement: departement,
          lieu_livraison: lieuLivraison,
          date_livraison_estimee: dateLivraison
        })
      });

      const data = await response.json();

      if (!data.success) {
        alert('Erreur: ' + (data.error || 'Impossible de modifier la commande'));
        return;
      }

      alert(`✅ Commande ${window.currentOrderNumeroModifier} modifiée avec succès !`);
      fermerModalModifier();

      // Recharger la liste
      loadAllOrders();

    } catch (error) {
      console.error('Erreur modification:', error);
      alert('Erreur lors de la modification: ' + error.message);
    }
  });
}

// =========== ACTIONS COMMANDES ===========

// Voir les détails d'une commande
window.voirCommande = async function(numeroBC) {
  console.log('👁️ Voir commande SuperAdmin:', numeroBC);

  // Trouver la commande dans allOrders
  const order = allOrders.find(o => o.numero_commande === numeroBC);
  if (!order) {
    alert('Commande introuvable');
    return;
  }

  // Charger les détails complets via l'API
  try {
    const response = await fetch(`../../api/orders.php?action=get&id=${order.id}`);
    const data = await response.json();

    if (!data.success) {
      alert('Erreur: ' + (data.error || 'Impossible de charger les détails'));
      return;
    }

    const orderDetails = data.order;
    const articles = data.articles || [];
    const piecesJointes = data.pieces_jointes || []; // Pièces jointes depuis l'API

    // Vérifier si la commande est en retard
    const estEnRetard = orderDetails.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(orderDetails.statut) &&
                         orderDetails.date_livraison_estimee &&
                         new Date(orderDetails.date_livraison_estimee) < new Date());

    // Construire le HTML des détails
    let detailsHTML = `
      <div style="display: grid; gap: 16px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <strong style="color: #1E2A52;">N° Commande:</strong><br>
            ${orderDetails.numero_commande}
          </div>
          <div>
            <strong style="color: #1E2A52;">Statut:</strong><br>
            <span class="badge ${STATUT_BADGE[orderDetails.statut]?.class || 'b-grey'}">
              ${STATUT_BADGE[orderDetails.statut]?.label || orderDetails.statut}
            </span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <strong style="color: #1E2A52;">Demandeur:</strong><br>
            ${orderDetails.demandeur_prenom || ''} ${orderDetails.demandeur_nom || ''}
            ${orderDetails.demandeur_departement ? `<br><small style="color: #666;">${orderDetails.demandeur_departement}</small>` : ''}
          </div>
          <div>
            <strong style="color: #1E2A52;">Fournisseur:</strong><br>
            ${orderDetails.fournisseur_nom || '—'}
          </div>
        </div>

        <div>
          <strong style="color: #1E2A52;">Description:</strong><br>
          ${orderDetails.description || '—'}
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <strong style="color: #1E2A52;">Lieu de livraison:</strong><br>
            ${orderDetails.lieu_livraison || '—'}
          </div>
          <div>
            <strong style="color: #1E2A52;">Date livraison estimée:</strong><br>
            <span style="${estEnRetard ? 'color: #dc2626; font-weight: 700; background: #fee2e2; padding: 4px 8px; border-radius: 6px; display: inline-block;' : ''}">
              ${estEnRetard ? '⚠️ ' : ''}${formatDateFR(orderDetails.date_livraison_estimee)}${estEnRetard ? ' (EN RETARD)' : ''}
            </span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <strong style="color: #1E2A52;">Date création:</strong><br>
            ${formatDateFR(orderDetails.date_creation)}
          </div>
          <div>
            <!-- Espace réservé pour d'autres informations -->
          </div>
        </div>

        <div>
          <strong style="color: #1E2A52;">Articles:</strong>
          <div style="margin-top: 8px; border: 1px solid #ddd; border-radius: 8px; overflow: hidden;">
            <table style="width: 100%; border-collapse: collapse;">
              <thead style="background: #f3f4f6;">
                <tr>
                  <th style="padding: 8px; text-align: left; font-size: 11px;">Désignation</th>
                  <th style="padding: 8px; text-align: right; font-size: 11px;">Qté</th>
                  <th style="padding: 8px; text-align: right; font-size: 11px;">PU</th>
                  <th style="padding: 8px; text-align: right; font-size: 11px;">TVA</th>
                  <th style="padding: 8px; text-align: right; font-size: 11px;">Total TTC</th>
                </tr>
              </thead>
              <tbody>
                ${articles.map(art => `
                  <tr>
                    <td style="padding: 8px; font-size: 12px;">${art.designation}</td>
                    <td style="padding: 8px; text-align: right; font-size: 12px;">${art.quantite}</td>
                    <td style="padding: 8px; text-align: right; font-size: 12px;">${formatMontant(art.prix_unitaire)}</td>
                    <td style="padding: 8px; text-align: right; font-size: 12px;">${art.tva_taux}%</td>
                    <td style="padding: 8px; text-align: right; font-size: 12px;"><strong>${formatMontant(art.total_ttc)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
              <tfoot style="background: #f9fafb; font-weight: bold;">
                <tr>
                  <td colspan="4" style="padding: 8px; text-align: right; font-size: 12px;">Total HT:</td>
                  <td style="padding: 8px; text-align: right; font-size: 12px;">${formatMontant(orderDetails.montant_ht)}</td>
                </tr>
                <tr>
                  <td colspan="4" style="padding: 8px; text-align: right; font-size: 12px;">Total TVA:</td>
                  <td style="padding: 8px; text-align: right; font-size: 12px;">${formatMontant(orderDetails.montant_tva)}</td>
                </tr>
                <tr style="background: #1E2A52; color: white;">
                  <td colspan="4" style="padding: 8px; text-align: right; font-size: 13px;">Total TTC:</td>
                  <td style="padding: 8px; text-align: right; font-size: 13px;">${formatMontant(orderDetails.montant_ttc)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        ${piecesJointes.length > 0 ? `
        <div>
          <strong style="color: #1E2A52;">Pièces jointes (${piecesJointes.length}):</strong>
          <div style="margin-top: 8px; display: grid; gap: 8px;">
            ${piecesJointes.map(pj => {
              // Construire le chemin correct - les fichiers sont dans uploads/
              let cheminFichier = '../../uploads/' + (pj.chemin_fichier || '');

              // Déterminer l'icône et le titre selon la catégorie
              let icon = '📎';
              let titre = pj.nom_fichier || 'Document';

              if (pj.categorie === 'bon_commande') {
                icon = '📄';
                titre = 'Bon de Commande (BC)';
              } else if (pj.categorie === 'bc_signe') {
                icon = '✅';
                titre = 'Bon de Commande Signé';
              } else if (pj.categorie === 'devis') {
                icon = '💰';
                titre = 'Devis';
              } else if (pj.categorie === 'facture') {
                icon = '🧾';
                titre = 'Facture';
              } else if (pj.categorie === 'bon_livraison') {
                icon = '📦';
                titre = 'Bon de Livraison';
              }

              // Ajouter le nom du fichier si ce n'est pas déjà dans le titre
              if (pj.nom_fichier && titre === 'Document') {
                titre = pj.nom_fichier;
              }

              return `
              <div style="padding: 12px; border: 1px solid #ddd; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; background: #fafafa;">
                <div style="flex: 1;">
                  <div style="font-weight: 600; font-size: 13px; color: #1E2A52;">
                    ${icon} ${titre}
                  </div>
                  ${pj.nom_fichier && titre !== pj.nom_fichier ? `<div style="font-size: 11px; color: #666; margin-top: 2px;">${pj.nom_fichier}</div>` : ''}
                  <div style="font-size: 11px; color: #888; margin-top: 4px;">
                    Ajouté le ${formatDateFR(pj.date_ajout)}${pj.taille_octets ? ` • ${Math.round(pj.taille_octets / 1024)} Ko` : ''}
                  </div>
                </div>
                <div style="display: flex; gap: 6px;">
                  ${pj.chemin_fichier && pj.chemin_fichier.toLowerCase().endsWith('.pdf') ? `
                    <a href="${cheminFichier}" target="_blank" class="btn btn-sm btn-ghost" style="text-decoration: none;" title="Voir le PDF">
                      👁️ Voir
                    </a>
                  ` : ''}
                  <a href="${cheminFichier}" download="${pj.nom_fichier}" class="btn btn-sm" style="text-decoration: none; background: #1E2A52; color: white;" title="Télécharger">
                    📥 Télécharger
                  </a>
                </div>
              </div>
              `;
            }).join('')}
          </div>
        </div>
        ` : `
        <div>
          <strong style="color: #1E2A52;">Pièces jointes:</strong>
          <div style="margin-top: 8px; padding: 20px; text-align: center; border: 1px dashed #ddd; border-radius: 8px; color: #888;">
            📎 Aucune pièce jointe pour cette commande
          </div>
        </div>
        `}
      </div>
    `;

    // Afficher dans le modal
    const modalDetailsContent = document.getElementById('modalDetailsContent');
    const modalDetailsTitle = document.getElementById('modalDetailsTitle');
    const modalDetails = document.getElementById('modalDetails');

    if (modalDetailsTitle) {
      modalDetailsTitle.textContent = `Détails de la commande ${numeroBC}`;
    }

    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = detailsHTML;
    }

    if (modalDetails) {
      modalDetails.hidden = false;
    }

  } catch (error) {
    console.error('Erreur chargement détails:', error);
    alert('Erreur lors du chargement des détails: ' + error.message);
  }
};

// Modifier une commande
window.modifierCommande = async function(numeroBC) {
  console.log('✏️ Modifier commande:', numeroBC);

  // Trouver la commande
  const order = allOrders.find(o => o.numero_commande === numeroBC);
  if (!order) {
    alert('Commande introuvable');
    return;
  }

  // Charger les détails complets
  try {
    const response = await fetch(`../../api/orders.php?action=get&id=${order.id}`);
    const data = await response.json();

    if (!data.success) {
      alert('Erreur: ' + (data.error || 'Impossible de charger les détails'));
      return;
    }

    const orderDetails = data.order;

    // Pré-remplir le formulaire
    const inputDepartement = document.getElementById('inputDepartement');
    const inputLieuLivraison = document.getElementById('inputLieuLivraison');
    const inputDateLivraison = document.getElementById('inputDateLivraison');
    const modalModifierTitle = document.getElementById('modalModifierTitle');

    if (inputDepartement) inputDepartement.value = orderDetails.demandeur_departement || '';
    if (inputLieuLivraison) inputLieuLivraison.value = orderDetails.lieu_livraison || '';
    if (inputDateLivraison) inputDateLivraison.value = orderDetails.date_livraison_estimee || '';

    if (modalModifierTitle) {
      modalModifierTitle.textContent = `Modifier la commande ${numeroBC}`;
    }

    // Stocker l'ID de la commande pour la sauvegarde
    window.currentOrderIdModifier = order.id;
    window.currentOrderNumeroModifier = numeroBC;

    // Ouvrir le modal
    const modalModifier = document.getElementById('modalModifier');
    if (modalModifier) {
      modalModifier.hidden = false;
    }

  } catch (error) {
    console.error('Erreur chargement commande:', error);
    alert('Erreur lors du chargement: ' + error.message);
  }
};

// Changer le statut d'une commande
window.changerStatut = function(numeroBC) {
  console.log('🔄 Changer statut:', numeroBC);

  currentCommandeIdStatut = numeroBC;

  if (modalStatutTitle) {
    modalStatutTitle.textContent = `Changer le statut de ${numeroBC}`;
  }

  if (modalStatut) {
    modalStatut.hidden = false;
  }
};

// Supprimer une commande
window.supprimerCommande = async function(numeroBC) {
  console.log('🗑️ Supprimer commande:', numeroBC);

  // Trouver la commande
  const order = allOrders.find(o => o.numero_commande === numeroBC);
  if (!order) {
    alert('Commande introuvable');
    return;
  }

  // Vérifier si la commande peut être supprimée (tant que le BC n'est pas envoyé)
  const statutsNonSupprimables = ['bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'];
  if (statutsNonSupprimables.includes(order.statut)) {
    alert(`⚠️ Impossible de supprimer cette commande\n\nLes commandes ne peuvent être supprimées qu'avant l'envoi du BC.\n\nStatut actuel: ${STATUT_BADGE[order.statut]?.label || order.statut}`);
    return;
  }

  const confirmation = confirm(`⚠️ ATTENTION ⚠️\n\nVoulez-vous vraiment supprimer la commande ${numeroBC} ?\n\nCette action est IRRÉVERSIBLE et supprimera:\n- La commande\n- Tous les articles associés\n- L'historique des actions\n- Les documents liés\n\nÊtes-vous sûr(e) ?`);

  if (!confirmation) return;

  const doubleConfirmation = confirm(`Dernière confirmation:\n\nTapez OK pour supprimer définitivement ${numeroBC}`);

  if (!doubleConfirmation) return;

  try {
    const response = await fetch('../../api/orders.php?action=delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id: order.id })
    });

    const data = await response.json();

    if (!data.success) {
      alert('Erreur: ' + (data.error || 'Impossible de supprimer la commande'));
      return;
    }

    alert(`✅ ${data.message || 'Commande supprimée avec succès !'}`);
    console.log('Commande supprimée:', numeroBC);

    // Recharger la liste
    loadAllOrders();

  } catch (error) {
    console.error('Erreur suppression:', error);
    alert('Erreur lors de la suppression: ' + error.message);
  }
};

// =========== FILTRES ===========

const filterStatut = document.getElementById('filterStatut');
const filterDepartement = document.getElementById('filterDepartement');
const filterRole = document.getElementById('filterRole');
const filterDateDebut = document.getElementById('filterDateDebut');
const filterDateFin = document.getElementById('filterDateFin');
const btnAppliquerFiltres = document.getElementById('btnAppliquerFiltres');
const btnResetFiltres = document.getElementById('btnResetFiltres');
const searchInput = document.getElementById('searchInput');

// Appliquer les filtres
function appliquerFiltres() {
  const statutValue = filterStatut ? filterStatut.value.toLowerCase() : '';
  const departementValue = filterDepartement ? filterDepartement.value.toLowerCase() : '';
  const roleValue = filterRole ? filterRole.value.toLowerCase() : '';
  const dateDebutValue = filterDateDebut ? filterDateDebut.value : '';
  const dateFinValue = filterDateFin ? filterDateFin.value : '';
  const searchValue = searchInput ? searchInput.value.toLowerCase() : '';

  console.log('🔍 Filtres appliqués:', {
    statut: statutValue,
    departement: departementValue,
    role: roleValue,
    dateDebut: dateDebutValue,
    dateFin: dateFinValue,
    recherche: searchValue
  });

  const tableBody = document.getElementById('tableBody');
  if (!tableBody) return;

  const rows = tableBody.querySelectorAll('tr');

  rows.forEach(row => {
    const numero = row.cells[0]?.textContent.toLowerCase() || '';
    const demandeur = row.cells[1]?.textContent.toLowerCase() || '';
    const departement = row.cells[2]?.textContent.toLowerCase() || '';
    const fournisseur = row.cells[3]?.textContent.toLowerCase() || '';
    const statut = row.cells[6]?.textContent.toLowerCase() || '';

    let visible = true;

    // Filtre par statut
    if (statutValue && !statut.includes(statutValue)) {
      visible = false;
    }

    // Filtre par département
    if (departementValue && !departement.includes(departementValue)) {
      visible = false;
    }

    // Filtre par recherche
    if (searchValue && !numero.includes(searchValue) && !demandeur.includes(searchValue) && !fournisseur.includes(searchValue)) {
      visible = false;
    }

    // TODO: Filtres par date et rôle (nécessite des attributs data supplémentaires dans le HTML)

    row.style.display = visible ? '' : 'none';
  });

  // Mettre à jour les KPI en fonction des filtres
  updateKPIsBasedOnFilters(rows);
}

// Mettre à jour les KPIs
function updateKPIsBasedOnFilters(rows) {
  let total = 0;
  let enCours = 0;
  let aValider = 0;
  let livrees = 0;
  let retards = 0;

  rows.forEach(row => {
    if (row.style.display !== 'none') {
      total++;
      const statut = row.cells[6]?.textContent.toLowerCase() || '';

      if (statut.includes('en cours')) enCours++;
      if (statut.includes('valider')) aValider++;
      if (statut.includes('livr')) livrees++;
      if (statut.includes('retard')) retards++;
    }
  });

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiEnCours = document.getElementById('kpiEnCours');
  const kpiAValider = document.getElementById('kpiAValider');
  const kpiLivrees = document.getElementById('kpiLivrees');
  const kpiRetards = document.getElementById('kpiRetards');

  if (kpiTotal) kpiTotal.textContent = total;
  if (kpiEnCours) kpiEnCours.textContent = enCours;
  if (kpiAValider) kpiAValider.textContent = aValider;
  if (kpiLivrees) kpiLivrees.textContent = livrees;
  if (kpiRetards) kpiRetards.textContent = retards;
}

// Écouter les changements
if (searchInput) searchInput.addEventListener('input', appliquerFiltres);

if (btnAppliquerFiltres) {
  btnAppliquerFiltres.addEventListener('click', appliquerFiltres);
}

// Réinitialiser les filtres
if (btnResetFiltres) {
  btnResetFiltres.addEventListener('click', () => {
    if (filterStatut) filterStatut.value = '';
    if (filterDepartement) filterDepartement.value = '';
    if (filterRole) filterRole.value = '';
    if (filterDateDebut) filterDateDebut.value = '';
    if (filterDateFin) filterDateFin.value = '';
    if (searchInput) searchInput.value = '';

    // Réafficher toutes les lignes
    const tableBody = document.getElementById('tableBody');
    if (tableBody) {
      const rows = tableBody.querySelectorAll('tr');
      rows.forEach(row => {
        row.style.display = '';
      });
      updateKPIsBasedOnFilters(rows);
    }
  });
}

// =========== EXPORT ===========

// Export CSV
const btnExportCsv = document.getElementById('btnExportCsv');
if (btnExportCsv) {
  btnExportCsv.addEventListener('click', () => {
    console.log('📥 Export CSV demandé');
    alert('📥 Export CSV\n\nFonctionnalité en cours de développement\n\nLe fichier CSV sera généré avec toutes les commandes visibles après filtrage.');
  });
}

// Export PDF
const btnExportPdf = document.getElementById('btnExportPdf');
if (btnExportPdf) {
  btnExportPdf.addEventListener('click', () => {
    console.log('📄 Export PDF demandé');
    alert('📄 Export PDF\n\nFonctionnalité en cours de développement\n\nUn rapport PDF sera généré avec toutes les commandes visibles après filtrage.');
  });
}

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 Page Commandes SuperAdmin - Chargement...');

  // Charger toutes les commandes
  loadAllOrders();

  // Recherche
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchOrders(e.target.value);
    });
  }

  // Filtres
  const filterStatutSelect = document.getElementById('filterStatut');
  const filterDeptSelect = document.getElementById('filterDepartement');
  const btnReset = document.getElementById('btnResetFiltres');

  if (filterStatutSelect) {
    filterStatutSelect.addEventListener('change', (e) => {
      filterByStatut(e.target.value);
    });
  }

  if (filterDeptSelect) {
    filterDeptSelect.addEventListener('change', (e) => {
      filterByDepartement(e.target.value);
    });
  }

  if (btnReset) {
    btnReset.addEventListener('click', resetFilters);
  }
});

console.log('✅ Gestionnaire de commandes SuperAdmin initialisé');
