/* ================================================================
   SAE-Colis - Dashboard SuperAdmin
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
  'en_attente_validation': { class: 'b-grey', label: '⏳ En attente validation' },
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
let allUsers = [];
let allFournisseurs = [];

/* ========== CHARGEMENT DES KPIs GLOBAUX ========== */
async function loadGlobalStats() {
  try {
    // Charger les commandes
    const ordersResponse = await fetch('../../api/orders.php?action=stats');
    const ordersData = await ordersResponse.json();

    if (!ordersData.success) throw new Error(ordersData.error);

    const stats = ordersData.stats;

    // Total commandes
    const totalCommandes = stats.total || 0;
    document.getElementById('kpiTotalCommandes').textContent = totalCommandes;

    // Montant total
    const montantTotal = stats.total_montant || 0;
    document.getElementById('kpiMontantTotal').textContent = formatMontant(montantTotal);

    // Commandes en cours (tous les statuts sauf brouillon, livree, payee, refusee)
    const enCours = stats.by_statut
      ?.filter(s => !['brouillon', 'livree', 'payee', 'refusee'].includes(s.statut))
      .reduce((sum, s) => sum + parseInt(s.count || 0), 0) || 0;
    document.getElementById('kpiEnCours').textContent = enCours;

    // Charger les utilisateurs
    const usersResponse = await fetch('../../api/users.php?action=list');
    const usersData = await usersResponse.json();

    if (usersData.success) {
      const utilisateursActifs = usersData.users?.length || 0;
      document.getElementById('kpiUtilisateurs').textContent = utilisateursActifs;
      allUsers = usersData.users || [];
    }

    // Charger les fournisseurs
    const fournisseursResponse = await fetch('../../api/suppliers.php?action=list');
    const fournisseursData = await fournisseursResponse.json();

    if (fournisseursData.success) {
      const fournisseursActifs = fournisseursData.fournisseurs?.length || 0;
      document.getElementById('kpiFournisseurs').textContent = fournisseursActifs;
      allFournisseurs = fournisseursData.fournisseurs || [];
    }

    // Commandes en retard (alertes système)
    const retards = stats.retard || 0;
    const kpiProblemes = document.getElementById('kpiProblemes');
    if (kpiProblemes) {
      kpiProblemes.textContent = retards;
      // Changer la couleur si retards
      const kpiCard = kpiProblemes.closest('.kpi');
      if (kpiCard) {
        if (retards > 0) {
          kpiCard.style.background = 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)';
          kpiProblemes.style.color = '#dc2626';
        } else {
          kpiCard.style.background = '';
          kpiProblemes.style.color = '';
        }
      }
    }

    console.log('✅ Stats globales superadmin chargées');

  } catch (error) {
    console.error('❌ Erreur chargement stats:', error);
  }
}

/* ========== CHARGEMENT DES STATS PAR RÔLE ========== */
async function loadStatsByRole() {
  try {
    // Attendre que les utilisateurs soient chargés
    if (allUsers.length === 0) {
      // Recharger les utilisateurs si nécessaire
      const usersResponse = await fetch('../../api/users.php?action=list');
      const usersData = await usersResponse.json();
      if (usersData.success) {
        allUsers = usersData.users || [];
      }
    }

    // Attendre que les commandes soient chargées
    if (allOrders.length === 0) {
      const ordersResponse = await fetch('../../api/orders.php?action=list');
      const ordersData = await ordersResponse.json();
      if (ordersData.success) {
        allOrders = ordersData.orders || [];
      }
    }

    // Compter les utilisateurs par rôle
    const roleStats = {};
    allUsers.forEach(user => {
      const role = user.role || 'inconnu';
      if (!roleStats[role]) {
        roleStats[role] = { count: 0 };
      }
      roleStats[role].count++;
    });

    // Compter les actions par rôle
    const commandesCreees = allOrders.length;
    const validations = allOrders.filter(o => o.date_validation).length;
    const signatures = allOrders.filter(o => o.date_signature).length;
    const distributions = allOrders.filter(o => o.date_livraison).length;

    // Mettre à jour le DOM
    const agentsCount = roleStats['agent']?.count || 0;
    const sfCount = roleStats['sf']?.count || 0;
    const directeurCount = roleStats['directeur']?.count || 0;
    const critCount = roleStats['crit']?.count || 0;

    // AGENTS
    const roleAgentsCountEl = document.getElementById('roleAgentsCount');
    const roleAgentsActionsEl = document.getElementById('roleAgentsActions');
    if (roleAgentsCountEl) {
      roleAgentsCountEl.textContent = `${agentsCount} utilisateur${agentsCount > 1 ? 's' : ''}`;
    }
    if (roleAgentsActionsEl) {
      roleAgentsActionsEl.textContent = `${commandesCreees} commande${commandesCreees > 1 ? 's' : ''} créée${commandesCreees > 1 ? 's' : ''}`;
    }

    // SERVICE FINANCIER
    const roleSFCountEl = document.getElementById('roleSFCount');
    const roleSFActionsEl = document.getElementById('roleSFActions');
    if (roleSFCountEl) {
      roleSFCountEl.textContent = `${sfCount} utilisateur${sfCount > 1 ? 's' : ''}`;
    }
    if (roleSFActionsEl) {
      roleSFActionsEl.textContent = `${validations} validation${validations > 1 ? 's' : ''}`;
    }

    // DIRECTEUR
    const roleDirecteurCountEl = document.getElementById('roleDirecteurCount');
    const roleDirecteurActionsEl = document.getElementById('roleDirecteurActions');
    if (roleDirecteurCountEl) {
      roleDirecteurCountEl.textContent = `${directeurCount} utilisateur${directeurCount > 1 ? 's' : ''}`;
    }
    if (roleDirecteurActionsEl) {
      roleDirecteurActionsEl.textContent = `${signatures} signature${signatures > 1 ? 's' : ''}`;
    }

    // CRIT
    const roleCRITCountEl = document.getElementById('roleCRITCount');
    const roleCRITActionsEl = document.getElementById('roleCRITActions');
    if (roleCRITCountEl) {
      roleCRITCountEl.textContent = `${critCount} utilisateur${critCount > 1 ? 's' : ''}`;
    }
    if (roleCRITActionsEl) {
      roleCRITActionsEl.textContent = `${distributions} distribution${distributions > 1 ? 's' : ''}`;
    }

    console.log('✅ Stats par rôle chargées:', { agentsCount, sfCount, directeurCount, critCount });

  } catch (error) {
    console.error('❌ Erreur chargement stats par rôle:', error);
  }
}

/* ========== CHARGEMENT DES STATS SYSTÈME CE MOIS ========== */
async function loadSystemStats() {
  try {
    const response = await fetch('../../api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error);

    const orders = data.orders || [];

    // Filtrer les commandes du mois en cours
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const commandesCeMois = orders.filter(order => {
      const dateCreation = new Date(order.date_creation);
      return dateCreation >= monthStart;
    });

    // Commandes créées ce mois
    const commandesCreees = commandesCeMois.length;
    document.getElementById('kpiCommandesCreees').textContent = commandesCreees;

    // Commandes validées ce mois (validee, signee, bc_envoye, expediee, recue_iut, livree, payee)
    const commandesValidees = commandesCeMois.filter(order =>
      ['validee', 'signee', 'bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(order.statut)
    ).length;
    document.getElementById('kpiCommandesValidees').textContent = commandesValidees;

    // Taux de validation
    const tauxValidation = commandesCreees > 0
      ? Math.round((commandesValidees / commandesCreees) * 100)
      : 0;
    document.getElementById('kpiTauxValidation').textContent = `${tauxValidation}%`;

    // Délai moyen de traitement (de la création à la validation)
    const commandesAvecDelai = commandesCeMois.filter(order =>
      order.date_validation && order.date_creation
    );

    if (commandesAvecDelai.length > 0) {
      const delaisJours = commandesAvecDelai.map(order => {
        const creation = new Date(order.date_creation);
        const validation = new Date(order.date_validation);
        const diffMs = validation - creation;
        return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      });

      const delaiMoyen = delaisJours.reduce((sum, d) => sum + d, 0) / delaisJours.length;
      document.getElementById('kpiDelaiMoyen').textContent = `${delaiMoyen.toFixed(1)} j`;
    } else {
      document.getElementById('kpiDelaiMoyen').textContent = '—';
    }

    console.log('✅ Stats système ce mois chargées');

  } catch (error) {
    console.error('❌ Erreur chargement stats système:', error);
  }
}

/* ========== CHARGEMENT DES STATS PAR DÉPARTEMENT ========== */
async function loadStatsByDepartement() {
  try {
    const response = await fetch('../../api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error);

    allOrders = data.orders || [];

    // Regrouper par département
    const deptStats = {};

    allOrders.forEach(order => {
      const dept = order.demandeur_departement || 'Non défini';
      if (!deptStats[dept]) {
        deptStats[dept] = {
          commandes: 0,
          montant: 0,
          enCours: 0,
          utilisateurs: new Set()
        };
      }
      deptStats[dept].commandes++;
      deptStats[dept].montant += parseFloat(order.montant_ttc || 0);

      if (!['livree', 'payee', 'refusee'].includes(order.statut)) {
        deptStats[dept].enCours++;
      }

      if (order.demandeur_id) {
        deptStats[dept].utilisateurs.add(order.demandeur_id);
      }
    });

    // Afficher dans le tableau
    const tbody = document.querySelector('table.dashboardTable tbody');
    if (!tbody) return;

    const depts = Object.keys(deptStats).sort();

    tbody.innerHTML = depts.map(dept => {
      const stats = deptStats[dept];
      return `
        <tr>
          <td><strong>${dept}</strong></td>
          <td>${stats.utilisateurs.size}</td>
          <td>${stats.commandes}</td>
          <td>${formatMontant(stats.montant)}</td>
          <td><span class="badge b-blue">${stats.enCours}</span></td>
        </tr>
      `;
    }).join('');

    console.log('✅ Stats par département chargées');

  } catch (error) {
    console.error('❌ Erreur chargement stats par département:', error);
  }
}

/* ========== CHARGEMENT DES DERNIÈRES COMMANDES ========== */
async function loadLastOrders() {
  try {
    const response = await fetch('../../api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) throw new Error(data.error);

    const orders = data.orders || [];

    // Trier : en retard d'abord, puis par date de création (plus récent en premier)
    const sortedOrders = orders.sort((a, b) => {
      const aEnRetard = a.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(a.statut) &&
                         a.date_livraison_estimee &&
                         new Date(a.date_livraison_estimee) < new Date());
      const bEnRetard = b.en_retard == 1 ||
                        (!['livree', 'payee', 'refusee'].includes(b.statut) &&
                         b.date_livraison_estimee &&
                         new Date(b.date_livraison_estimee) < new Date());

      // Les commandes en retard d'abord
      if (aEnRetard && !bEnRetard) return -1;
      if (!aEnRetard && bEnRetard) return 1;

      // Sinon, trier par date de création (plus récent en premier)
      const dateA = new Date(a.date_creation);
      const dateB = new Date(b.date_creation);
      return dateB - dateA;
    });

    // Prendre les 10 premières (en retard en priorité)
    const lastOrders = sortedOrders.slice(0, 10);

    // Afficher dans le tableau
    const tbody = document.getElementById('tableDernieresCommandes');
    if (!tbody) return;

    if (lastOrders.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 40px; color: #94a3b8;">
            Aucune commande
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = lastOrders.map(order => {
      const badge = STATUT_BADGE[order.statut] || { class: 'b-grey', label: order.statut };
      const nbPJ = order.nb_pieces_jointes || 0;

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
          <td>${order.demandeur_departement || '—'}</td>
          <td>${order.fournisseur_nom || '—'}</td>
          <td>${formatMontant(order.montant_ttc)}</td>
          <td>
            ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
          </td>
          <td><span class="badge ${badge.class}">${badge.label}</span></td>
          <td style="text-align:center;">
            <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPJ > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPJ > 0 ? '#1e40af' : '#6b7280'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
              📎 ${nbPJ}
            </span>
          </td>
          <td style="text-align:right; padding-right:16px;">
            <button class="btn-ghost btn-sm" onclick="window.location.href='commandes.html'">
              Voir
            </button>
          </td>
        </tr>
      `;
    }).join('');

    console.log('✅ Dernières commandes chargées:', lastOrders.length);

  } catch (error) {
    console.error('❌ Erreur chargement dernières commandes:', error);
  }
}

/* ========== RECHERCHE ========== */
function searchOrders(searchTerm) {
  if (!searchTerm || searchTerm.trim() === '') {
    loadLastOrders();
    return;
  }

  const tbody = document.getElementById('tableDernieresCommandes');
  if (!tbody) return;

  const term = searchTerm.toLowerCase().trim();
  const filtered = allOrders.filter(order => {
    return (
      (order.numero_commande && order.numero_commande.toLowerCase().includes(term)) ||
      (order.fournisseur_nom && order.fournisseur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_nom && order.demandeur_nom.toLowerCase().includes(term)) ||
      (order.demandeur_departement && order.demandeur_departement.toLowerCase().includes(term))
    );
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 40px; color: #94a3b8;">
          Aucune commande trouvée
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.slice(0, 10).map(order => {
    const badge = STATUT_BADGE[order.statut] || { class: 'b-grey', label: order.statut };
    const nbPJ = order.nb_pieces_jointes || 0;

    return `
      <tr>
        <td><strong>${order.numero_commande}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.demandeur_departement || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td>${formatMontant(order.montant_ttc)}</td>
        <td>${formatDateFR(order.date_creation)}</td>
        <td><span class="badge ${badge.class}">${badge.label}</span></td>
        <td style="text-align:center;">
          <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPJ > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPJ > 0 ? '#1e40af' : '#6b7280'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
            📎 ${nbPJ}
          </span>
        </td>
        <td style="text-align:right; padding-right:16px;">
          <button class="btn-ghost btn-sm" onclick="window.location.href='commandes.html'">
            Voir
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 Dashboard SuperAdmin - Chargement...');

  // Charger toutes les données
  loadGlobalStats();
  loadSystemStats();
  loadStatsByRole();
  loadStatsByDepartement();
  loadLastOrders();

  // Recherche
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchOrders(e.target.value);
    });
  }
});
