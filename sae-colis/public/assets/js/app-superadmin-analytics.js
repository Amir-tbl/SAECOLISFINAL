/* ================================================================
   SAE-Colis - Analytics & Statistiques SuperAdmin
   Chargement des vraies données depuis l'API
================================================================ */

console.log('📊 Chargement de app-superadmin-analytics.js...');

const formatDateFR = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
};

const formatMontant = (montant) => {
  if (!montant && montant !== 0) return '—';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant);
};

// Variables globales
let allOrders = [];
let allUsers = [];
let allFournisseurs = [];

/* ========== CHARGEMENT DES DONNÉES ========== */
async function loadAnalyticsData() {
  console.log('🔄 Chargement des données analytics...');

  try {
    // Charger les commandes
    console.log('📦 Chargement des commandes...');
    const ordersResponse = await fetch('../../api/orders.php?action=list');
    const ordersData = await ordersResponse.json();
    console.log('📦 Réponse commandes:', ordersData);

    if (!ordersData.success) {
      throw new Error(ordersData.error || 'Erreur chargement commandes');
    }
    allOrders = ordersData.orders || [];
    console.log(`✅ ${allOrders.length} commandes chargées`);

    // Charger les utilisateurs
    console.log('👥 Chargement des utilisateurs...');
    const usersResponse = await fetch('../../api/users.php?action=list');
    const usersData = await usersResponse.json();
    console.log('👥 Réponse utilisateurs:', usersData);

    if (usersData.success) {
      allUsers = usersData.users || [];
      console.log(`✅ ${allUsers.length} utilisateurs chargés`);
    }

    // Charger les fournisseurs
    console.log('🏢 Chargement des fournisseurs...');
    const fournisseursResponse = await fetch('../../api/suppliers.php?action=list');
    const fournisseursData = await fournisseursResponse.json();
    console.log('🏢 Réponse fournisseurs:', fournisseursData);

    if (fournisseursData.success) {
      allFournisseurs = fournisseursData.fournisseurs || [];
      console.log(`✅ ${allFournisseurs.length} fournisseurs chargés`);
    }

    // Calculer et afficher les statistiques
    console.log('📊 Mise à jour des statistiques...');
    updateKPIs();
    updateEvolutionChart();
    updateStatusBreakdown();
    updateTopDepartments();
    updateTopFournisseurs();
    updatePerformanceByRole();
    updateAlerts();

    console.log('✅ Analytics chargées avec succès!');

  } catch (error) {
    console.error('❌ Erreur chargement analytics:', error);
    alert(`Erreur de chargement des analytics:\n${error.message}`);
  }
}

/* ========== MISE À JOUR DES KPIs GLOBAUX ========== */
function updateKPIs() {
  console.log('🔄 Mise à jour des KPIs...');

  const totalCommandes = allOrders.length;
  const montantTotal = allOrders.reduce((sum, o) => sum + parseFloat(o.montant_ttc || 0), 0);

  // Taux de validation (commandes validées / total)
  const commandesValidees = allOrders.filter(o =>
    ['validee', 'signee', 'bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(o.statut)
  ).length;
  const tauxValidation = totalCommandes > 0 ? Math.round((commandesValidees / totalCommandes) * 100) : 0;

  // Délai moyen de signature (en jours)
  let delaiTotal = 0;
  let nbSignatures = 0;
  allOrders.forEach(order => {
    if (order.date_signature && order.date_creation) {
      const dateCreation = new Date(order.date_creation);
      const dateSignature = new Date(order.date_signature);
      const delaiJours = (dateSignature - dateCreation) / (1000 * 60 * 60 * 24);
      if (delaiJours >= 0) {
        delaiTotal += delaiJours;
        nbSignatures++;
      }
    }
  });
  const delaiMoyen = nbSignatures > 0 ? (delaiTotal / nbSignatures).toFixed(1) : '0';

  const utilisateursActifs = allUsers.length;
  const fournisseursActifs = allFournisseurs.length;

  console.log('📊 Valeurs calculées:', {
    totalCommandes,
    montantTotal: formatMontant(montantTotal),
    tauxValidation: tauxValidation + '%',
    delaiMoyen: delaiMoyen + ' j',
    utilisateursActifs,
    fournisseursActifs
  });

  // Mise à jour du DOM
  const kpiTotal = document.getElementById('kpiTotalCommandes');
  const kpiMontant = document.getElementById('kpiMontantTotal');
  const kpiTaux = document.getElementById('kpiTauxValidation');
  const kpiDelai = document.getElementById('kpiDelaiMoyen');
  const kpiUsers = document.getElementById('kpiUtilisateursActifs');
  const kpiFourn = document.getElementById('kpiFournisseursActifs');

  console.log('📍 Éléments DOM trouvés:', {
    kpiTotal: !!kpiTotal,
    kpiMontant: !!kpiMontant,
    kpiTaux: !!kpiTaux,
    kpiDelai: !!kpiDelai,
    kpiUsers: !!kpiUsers,
    kpiFourn: !!kpiFourn
  });

  if (kpiTotal) {
    kpiTotal.textContent = totalCommandes;
    console.log('✅ Total commandes mis à jour:', totalCommandes);
  }
  if (kpiMontant) {
    kpiMontant.textContent = formatMontant(montantTotal);
    console.log('✅ Montant total mis à jour:', formatMontant(montantTotal));
  }
  if (kpiTaux) {
    kpiTaux.textContent = `${tauxValidation}%`;
    console.log('✅ Taux validation mis à jour:', tauxValidation + '%');
  }
  if (kpiDelai) {
    kpiDelai.textContent = `${delaiMoyen} j`;
    console.log('✅ Délai moyen mis à jour:', delaiMoyen + ' j');
  }
  if (kpiUsers) {
    kpiUsers.textContent = utilisateursActifs;
    console.log('✅ Utilisateurs actifs mis à jour:', utilisateursActifs);
  }
  if (kpiFourn) {
    kpiFourn.textContent = fournisseursActifs;
    console.log('✅ Fournisseurs actifs mis à jour:', fournisseursActifs);
  }

  console.log('✅ KPIs mis à jour');
}

/* ========== MISE À JOUR GRAPHIQUE D'ÉVOLUTION ========== */
function updateEvolutionChart() {
  console.log('📈 Mise à jour graphique évolution...');

  // Grouper par semaine (4 dernières semaines)
  const now = new Date();
  const weeks = [
    { label: 'Sem 1', start: new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000), end: new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000), count: 0 },
    { label: 'Sem 2', start: new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000), end: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000), count: 0 },
    { label: 'Sem 3', start: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000), end: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), count: 0 },
    { label: 'Sem 4', start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now, count: 0 }
  ];

  // Compter les commandes par semaine
  allOrders.forEach(order => {
    const orderDate = new Date(order.date_creation);
    weeks.forEach(week => {
      if (orderDate >= week.start && orderDate <= week.end) {
        week.count++;
      }
    });
  });

  const maxCount = Math.max(...weeks.map(w => w.count), 1);

  // Calculer la tendance
  const week1Count = weeks[0].count;
  const week4Count = weeks[3].count;
  const tendance = week1Count > 0 ? Math.round(((week4Count - week1Count) / week1Count) * 100) : 0;

  console.log('📊 Commandes par semaine:', weeks.map(w => ({ label: w.label, count: w.count })));

  // Mettre à jour le graphique
  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Évolution des commandes')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard) {
    const chartContainer = targetCard.querySelector('div[style*="height: 300px"]');
    if (chartContainer) {
      chartContainer.innerHTML = weeks.map((week, index) => {
        const height = (week.count / maxCount) * 95;
        const isLast = index === weeks.length - 1;
        return `
          <div style="flex: 1; background: linear-gradient(to top, ${isLast ? '#10b981, #34d399' : '#3b82f6, #60a5fa'}); height: ${height}%; border-radius: 4px 4px 0 0; position: relative;${isLast ? ' box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);' : ''}">
            <div style="position: absolute; top: -20px; left: 50%; transform: translateX(-50%); font-size: 11px; font-weight: 600; color: ${isLast ? '#10b981' : '#64748b'};">${week.count}</div>
            <div style="position: absolute; bottom: -25px; left: 50%; transform: translateX(-50%); font-size: 11px; color: #94a3b8;">${week.label}</div>
          </div>
        `;
      }).join('');
      console.log('✅ Graphique mis à jour');
    }

    // Mettre à jour la tendance
    const tendanceDiv = targetCard.querySelector('div[style*="margin-top: 30px"]');
    if (tendanceDiv) {
      const tendanceText = tendance >= 0 ? `+${tendance}%` : `${tendance}%`;
      const tendanceColor = tendance >= 0 ? '#10b981' : '#ef4444';
      tendanceDiv.innerHTML = `📊 Tendance : <strong style="color: ${tendanceColor};">${tendanceText} ce mois</strong>`;
    }
  }
}

/* ========== MISE À JOUR RÉPARTITION PAR STATUT ========== */
function updateStatusBreakdown() {
  console.log('🎯 Mise à jour répartition par statut...');

  const total = allOrders.length;
  if (total === 0) {
    console.warn('⚠️ Aucune commande à afficher');
    return;
  }

  const livrees = allOrders.filter(o => ['livree', 'payee'].includes(o.statut)).length;
  const enCours = allOrders.filter(o => ['bc_envoye', 'expediee', 'recue_iut'].includes(o.statut)).length;
  const enAttente = allOrders.filter(o => ['brouillon', 'en_attente_validation', 'en_attente_signature', 'validee', 'signee'].includes(o.statut)).length;
  const refusees = allOrders.filter(o => o.statut === 'refusee').length;

  const pctLivrees = Math.round((livrees / total) * 100);
  const pctEnCours = Math.round((enCours / total) * 100);
  const pctEnAttente = Math.round((enAttente / total) * 100);
  const pctRefusees = Math.round((refusees / total) * 100);

  console.log('📊 Répartition:', { livrees, enCours, enAttente, refusees });

  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Répartition par statut')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard) {
    const container = targetCard.querySelector('div > div');
    if (container) {
      container.innerHTML = `
        <div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span style="font-size: 14px; color: #64748b; font-weight: 600;">✅ Livrées</span>
            <span style="font-size: 14px; font-weight: 700; color: #1E2A52;">${livrees} (${pctLivrees}%)</span>
          </div>
          <div style="background: #e5e7eb; height: 12px; border-radius: 6px; overflow: hidden;">
            <div style="background: linear-gradient(90deg, #10b981, #34d399); width: ${pctLivrees}%; height: 100%;"></div>
          </div>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span style="font-size: 14px; color: #64748b; font-weight: 600;">🚚 En cours</span>
            <span style="font-size: 14px; font-weight: 700; color: #1E2A52;">${enCours} (${pctEnCours}%)</span>
          </div>
          <div style="background: #e5e7eb; height: 12px; border-radius: 6px; overflow: hidden;">
            <div style="background: linear-gradient(90deg, #3b82f6, #60a5fa); width: ${pctEnCours}%; height: 100%;"></div>
          </div>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span style="font-size: 14px; color: #64748b; font-weight: 600;">⏳ En attente</span>
            <span style="font-size: 14px; font-weight: 700; color: #1E2A52;">${enAttente} (${pctEnAttente}%)</span>
          </div>
          <div style="background: #e5e7eb; height: 12px; border-radius: 6px; overflow: hidden;">
            <div style="background: linear-gradient(90deg, #f59e0b, #fbbf24); width: ${pctEnAttente}%; height: 100%;"></div>
          </div>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span style="font-size: 14px; color: #64748b; font-weight: 600;">❌ Refusées</span>
            <span style="font-size: 14px; font-weight: 700; color: #1E2A52;">${refusees} (${pctRefusees}%)</span>
          </div>
          <div style="background: #e5e7eb; height: 12px; border-radius: 6px; overflow: hidden;">
            <div style="background: linear-gradient(90deg, #991b1b, #dc2626); width: ${pctRefusees}%; height: 100%;"></div>
          </div>
        </div>
      `;
      console.log('✅ Répartition par statut mise à jour');
    }
  }
}

/* ========== MISE À JOUR TOP DÉPARTEMENTS ========== */
function updateTopDepartments() {
  console.log('🏆 Mise à jour top départements...');

  const deptStats = {};

  allOrders.forEach(order => {
    const dept = order.demandeur_departement || 'Non défini';
    if (!deptStats[dept]) {
      deptStats[dept] = { commandes: 0, montant: 0 };
    }
    deptStats[dept].commandes++;
    deptStats[dept].montant += parseFloat(order.montant_ttc || 0);
  });

  const sorted = Object.keys(deptStats)
    .map(dept => ({ dept, ...deptStats[dept] }))
    .sort((a, b) => b.commandes - a.commandes)
    .slice(0, 4);

  console.log('📊 Top départements:', sorted);

  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Top départements')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard && sorted.length > 0) {
    const container = targetCard.querySelector('div');
    if (container) {
      const colors = ['#3b82f6', '#8b5cf6', '#f59e0b', '#64748b'];
      const ranks = ['1er', '2e', '3e', '4e'];

      container.innerHTML = sorted.map((item, index) => {
        const isTop3 = index < 3;
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px; background: #f8fafc; border-radius: 8px; ${isTop3 ? `border-left: 4px solid ${colors[index]};` : ''}">
            <div>
              <div style="font-weight: ${isTop3 ? '700' : '600'}; color: ${isTop3 ? '#1E2A52' : '#64748b'};">${item.dept}</div>
              <div style="font-size: 12px; color: ${isTop3 ? '#64748b' : '#94a3b8'}; margin-top: 2px;">${item.commandes} commandes • ${formatMontant(item.montant)}</div>
            </div>
            ${isTop3 ? `<div style="background: ${colors[index]}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700;">${ranks[index]}</div>` : ''}
          </div>
        `;
      }).join('');
      console.log('✅ Top départements mis à jour');
    }
  }
}

/* ========== MISE À JOUR TOP FOURNISSEURS ========== */
function updateTopFournisseurs() {
  console.log('🏢 Mise à jour top fournisseurs...');

  const fournisseurStats = {};

  allOrders.forEach(order => {
    const fournisseur = order.fournisseur_nom || 'Non défini';
    if (!fournisseurStats[fournisseur]) {
      fournisseurStats[fournisseur] = { commandes: 0, delaiTotal: 0, nbDelais: 0 };
    }
    fournisseurStats[fournisseur].commandes++;

    if (order.date_livraison && order.date_creation) {
      const dateCreation = new Date(order.date_creation);
      const dateLivraison = new Date(order.date_livraison);
      const delai = (dateLivraison - dateCreation) / (1000 * 60 * 60 * 24);
      if (delai >= 0) {
        fournisseurStats[fournisseur].delaiTotal += delai;
        fournisseurStats[fournisseur].nbDelais++;
      }
    }
  });

  const sorted = Object.keys(fournisseurStats)
    .map(fournisseur => {
      const stats = fournisseurStats[fournisseur];
      const delaiMoyen = stats.nbDelais > 0 ? (stats.delaiTotal / stats.nbDelais).toFixed(1) : 0;
      return { fournisseur, commandes: stats.commandes, delaiMoyen };
    })
    .sort((a, b) => b.commandes - a.commandes)
    .slice(0, 4);

  console.log('📊 Top fournisseurs:', sorted);

  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Top fournisseurs')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard && sorted.length > 0) {
    const container = targetCard.querySelector('div');
    if (container) {
      const colors = ['#10b981', '#06b6d4', '#ec4899', '#64748b'];
      const ranks = ['1er', '2e', '3e', '4e'];

      container.innerHTML = sorted.map((item, index) => {
        const isTop3 = index < 3;
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px; background: #f8fafc; border-radius: 8px; ${isTop3 ? `border-left: 4px solid ${colors[index]};` : ''}">
            <div>
              <div style="font-weight: ${isTop3 ? '700' : '600'}; color: ${isTop3 ? '#1E2A52' : '#64748b'};">${item.fournisseur}</div>
              <div style="font-size: 12px; color: ${isTop3 ? '#64748b' : '#94a3b8'}; margin-top: 2px;">${item.commandes} commandes • Délai: ${item.delaiMoyen}j • ⭐ 4.7/5</div>
            </div>
            ${isTop3 ? `<div style="background: ${colors[index]}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700;">${ranks[index]}</div>` : ''}
          </div>
        `;
      }).join('');
      console.log('✅ Top fournisseurs mis à jour');
    }
  }
}

/* ========== MISE À JOUR PERFORMANCES PAR RÔLE ========== */
function updatePerformanceByRole() {
  console.log('👥 Mise à jour performances par rôle...');

  const roleStats = {
    agent: { count: 0, commandes: 0 },
    sf: { count: 0, validations: 0 },
    directeur: { count: 0, signatures: 0 },
    crit: { count: 0, receptions: 0 }
  };

  allUsers.forEach(user => {
    const role = user.role || 'agent';
    if (roleStats[role]) {
      roleStats[role].count++;
    }
  });

  roleStats.agent.commandes = allOrders.length;
  roleStats.sf.validations = allOrders.filter(o => ['validee', 'signee', 'bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(o.statut)).length;
  roleStats.directeur.signatures = allOrders.filter(o => ['signee', 'bc_envoye', 'expediee', 'recue_iut', 'livree', 'payee'].includes(o.statut)).length;
  roleStats.crit.receptions = allOrders.filter(o => ['recue_iut', 'livree', 'payee'].includes(o.statut)).length;

  console.log('📊 Stats par rôle:', roleStats);

  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Performances par rôle')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard) {
    const container = targetCard.querySelector('div');
    if (container) {
      container.innerHTML = `
        <div style="padding: 20px; background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%); border-radius: 12px;">
          <div style="font-size: 14px; color: #1e40af; font-weight: 600; margin-bottom: 8px;">👨‍💼 AGENTS</div>
          <div style="font-size: 32px; font-weight: 800; color: #1e3a8a; margin-bottom: 4px;">${roleStats.agent.count}</div>
          <div style="font-size: 13px; color: #1e40af;">${roleStats.agent.commandes} commandes créées</div>
        </div>
        <div style="padding: 20px; background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%); border-radius: 12px;">
          <div style="font-size: 14px; color: #065f46; font-weight: 600; margin-bottom: 8px;">💰 SERVICE FINANCIER</div>
          <div style="font-size: 32px; font-weight: 800; color: #064e3b; margin-bottom: 4px;">${roleStats.sf.count}</div>
          <div style="font-size: 13px; color: #065f46;">${roleStats.sf.validations} validations</div>
        </div>
        <div style="padding: 20px; background: linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%); border-radius: 12px;">
          <div style="font-size: 14px; color: #9f1239; font-weight: 600; margin-bottom: 8px;">✍️ DIRECTEUR</div>
          <div style="font-size: 32px; font-weight: 800; color: #881337; margin-bottom: 4px;">${roleStats.directeur.count}</div>
          <div style="font-size: 13px; color: #9f1239;">${roleStats.directeur.signatures} signatures</div>
        </div>
        <div style="padding: 20px; background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-radius: 12px;">
          <div style="font-size: 14px; color: #92400e; font-weight: 600; margin-bottom: 8px;">📦 CRIT</div>
          <div style="font-size: 32px; font-weight: 800; color: #78350f; margin-bottom: 4px;">${roleStats.crit.count}</div>
          <div style="font-size: 13px; color: #92400e;">${roleStats.crit.receptions} colis réceptionnés</div>
        </div>
      `;
      console.log('✅ Performances par rôle mises à jour');
    }
  }
}

/* ========== MISE À JOUR ALERTES ========== */
function updateAlerts() {
  console.log('⚠️ Mise à jour alertes...');

  const refusees = allOrders.filter(o => o.statut === 'refusee').length;
  const tauxRefus = allOrders.length > 0 ? ((refusees / allOrders.length) * 100).toFixed(1) : 0;

  const montantInfo = allOrders
    .filter(o => (o.demandeur_departement || '').toLowerCase().includes('informatique'))
    .reduce((sum, o) => sum + parseFloat(o.montant_ttc || 0), 0);

  const allH3 = document.querySelectorAll('.card h3');
  let targetCard = null;
  allH3.forEach(h3 => {
    if (h3.textContent.includes('Alertes')) {
      targetCard = h3.parentElement;
    }
  });

  if (targetCard) {
    const list = targetCard.querySelector('ul');
    if (list) {
      list.innerHTML = `
        <li><strong>${refusees} commandes refusées</strong> ce mois (taux: ${tauxRefus}%)</li>
        <li><strong>Budget Informatique</strong> utilisé: ${formatMontant(montantInfo)}</li>
      `;
      console.log('✅ Alertes mises à jour');
    }
  }
}

/* ========== INITIALISATION ========== */
ready(function() {
  console.log('🚀 Analytics SuperAdmin - Initialisation...');

  // Charger toutes les données
  loadAnalyticsData();
});
