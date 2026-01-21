/* ================================================================
   SAE-Colis - Tableau de bord Directeur - CONNECTÉ À L'API
   Affichage des KPIs et aperçu des BC à signer
================================================================ */

ready(function() {
  console.log('Dashboard Directeur - Chargement...');

  const formatEuro = (n) => new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'}).format(n ?? 0);
  const formatDateFR = (d) => {
    if (!d) return '—';
    const date = new Date(d);
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
  };

  function genererBadgePiecesJointes(nbPJ) {
    if (nbPJ === 0) {
      return '<span style="color: #999; font-size: 12px;">—</span>';
    }
    return `<span style="display: inline-block; padding: 4px 8px; background: #E0F2FE; color: #0369A1; border-radius: 12px; font-size: 12px; font-weight: 600;">📎 ${nbPJ}</span>`;
  }

  /* ========== CHARGEMENT DES STATISTIQUES ========== */
  async function loadStats() {
    try {
      const response = await fetch('/sae-colis/api/orders.php?action=stats');
      const data = await response.json();

      if (data.success) {
        const stats = data.stats.by_statut || [];

        // KPIs
        const enAttente = stats.find(s => s.statut === 'en_attente_signature')?.count || 0;
        const signees = stats.find(s => s.statut === 'signee')?.count || 0;
        const refusees = stats.find(s => s.statut === 'refusee')?.count || 0;

        document.getElementById('kpiEnAttente').textContent = enAttente;
        document.getElementById('kpiSignesAujourdhui').textContent = '0'; // TODO: Calculer aujourd'hui
        document.getElementById('kpiSignesMois').textContent = signees;
        document.getElementById('kpiMontantMois').textContent = '0 €'; // TODO: Calculer montant
        document.getElementById('kpiUrgents').textContent = '0'; // TODO: Calculer urgents
        document.getElementById('kpiTotal').textContent = signees + refusees;

        console.log('✅ Statistiques chargées');
      }
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
  }

  /* ========== CHARGEMENT BC EN ATTENTE ========== */
  async function loadBCEnAttente() {
    try {
      const response = await fetch('/sae-colis/api/orders.php?action=list&statut=en_attente_signature');
      const data = await response.json();

      if (data.success) {
        const orders = data.orders || [];
        afficherApercu(orders);
        console.log(`✅ ${orders.length} BC en attente de signature`);
      }
    } catch (error) {
      console.error('Erreur chargement BC:', error);
    }
  }

  /* ========== AFFICHAGE APERÇU ========== */
  function afficherApercu(orders) {
    const tbody = document.getElementById('tablePreview');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (orders.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 40px; color: #94a3b8;">
            ✅ Aucun BC en attente de signature
          </td>
        </tr>
      `;
      return;
    }

    // Afficher les 5 premiers
    const apercu = orders.slice(0, 5);

    apercu.forEach(order => {
      const tr = document.createElement('tr');

      tr.innerHTML = `
        <td><strong>#BC-${order.id}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.demandeur_departement || order.departement || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td><strong>${formatEuro(parseFloat(order.montant_ttc || 0))}</strong></td>
        <td>${formatDateFR(order.date_validation)}</td>
        <td style="text-align:center;">
          ${genererBadgePiecesJointes(order.nb_pieces_jointes || 0)}
        </td>
        <td>
          <a href="signature.html" class="btn btn-sm">
            Consulter →
          </a>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  /* ========== STATISTIQUES MENSUELLES ========== */
  async function loadStatsMensuelles() {
    try {
      const response = await fetch('/sae-colis/api/orders.php?action=list&statut=signee');
      const data = await response.json();

      if (data.success) {
        const signes = data.orders || [];

        // Filtrer par mois
        const aujourdhui = new Date();
        const debutMois = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1);

        const signesMois = signes.filter(order => {
          const dateSign = new Date(order.date_signature);
          return dateSign >= debutMois;
        });

        document.getElementById('statNbSignatures').textContent = signesMois.length;

        const montantTotal = signesMois.reduce((sum, order) => sum + parseFloat(order.montant_ttc || 0), 0);
        document.getElementById('statMontantTotal').textContent = formatEuro(montantTotal);

        // Délai moyen
        let delaiMoyen = 0;
        if (signesMois.length > 0) {
          const delais = signesMois.map(order => {
            const dateValidation = new Date(order.date_validation);
            const dateSignature = new Date(order.date_signature);
            return Math.ceil((dateSignature - dateValidation) / (1000 * 60 * 60 * 24));
          });
          delaiMoyen = Math.round(delais.reduce((sum, d) => sum + d, 0) / delais.length * 10) / 10;
        }
        document.getElementById('statDelaiMoyen').textContent = delaiMoyen ? `${delaiMoyen} j` : '0 j';

        // Département le plus actif
        const departements = {};
        signesMois.forEach(order => {
          const dept = order.departement || 'Non spécifié';
          departements[dept] = (departements[dept] || 0) + 1;
        });

        let deptTop = '—';
        let maxCount = 0;
        for (const [dept, count] of Object.entries(departements)) {
          if (count > maxCount) {
            maxCount = count;
            deptTop = dept;
          }
        }
        document.getElementById('statDepartementTop').textContent = deptTop;
      }
    } catch (error) {
      console.error('Erreur chargement stats mensuelles:', error);
    }
  }

  /* ========== RECHERCHE ========== */
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      if (query) {
        window.location.href = `signature.html?search=${encodeURIComponent(query)}`;
      }
    });
  }

  /* ========== INITIALISATION ========== */
  loadStats();
  loadBCEnAttente();
  loadStatsMensuelles();

  console.log('✅ Dashboard Directeur chargé avec succès - CONNECTÉ À L\'API');
});
