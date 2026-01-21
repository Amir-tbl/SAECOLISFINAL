/* ================================================================
   SAE-Colis - Historique (historique.html)
   Chargement depuis API + Filtres (statut, dates, texte) + Export CSV
================================================================ */

/* ========== CHARGEMENT DES COMMANDES DEPUIS API ========== */
async function loadHistoryOrders() {
  const tbody = document.querySelector('#historyTable tbody');
  if (!tbody) return;

  try {
    const response = await fetch('/sae-colis/api/orders.php?action=list');
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Erreur chargement commandes');
    }

    let orders = data.orders || [];
    console.log('✅ Historique: commandes chargées:', orders.length);

    // Trier les commandes : en retard d'abord, puis les autres
    orders = orders.sort((a, b) => {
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

    if (orders.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 40px; color: #64748b;">
            <div style="font-size: 48px; margin-bottom: 12px;">📦</div>
            <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Aucune commande</div>
            <div style="font-size: 14px;">Créez votre première commande pour commencer</div>
            <div style="margin-top: 16px;">
              <a href="creer-envoi.html" class="btn">📦 Créer une commande</a>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    // Mapper les statuts aux badges (même mapping que app-agent.js)
    const STATUT_BADGE = {
      'brouillon': { class: 'b-grey', label: 'Brouillon' },
      'en_attente_validation': { class: 'b-grey', label: 'En attente' },
      'validee': { class: 'b-blue', label: 'Validée' },
      'signee': { class: 'b-blue', label: 'Signée' },
      'bc_envoye': { class: 'b-blue', label: 'BC envoyé' },
      'expediee': { class: 'b-blue', label: 'En cours' },
      'recue_iut': { class: 'b-blue', label: 'Reçue IUT' },
      'livree': { class: 'b-green', label: 'Livré' },
      'payee': { class: 'b-green', label: 'Payée' },
      'refusee': { class: 'b-red', label: 'Refusée' }
    };

    const formatDateFR = (d) => {
      if (!d) return '—';
      const date = new Date(d);
      return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' }).format(date);
    };

    const formatMontant = (montant) => {
      if (!montant && montant !== 0) return '—';
      return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant);
    };

    tbody.innerHTML = orders.map(order => {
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
          <td data-col="numero"><strong>#${order.numero_commande}</strong></td>
          <td data-col="demandeur">${order.demandeur_nom || '—'}</td>
          <td data-col="fournisseur">${order.fournisseur_nom || '—'}</td>
          <td data-col="montant">${formatMontant(order.montant_ttc)}</td>
          <td data-col="date" data-iso="${order.date_creation}">
            ${estEnRetard ? '<span style="color: #dc2626; font-weight: 700;">⚠️ ' : ''}${formatDateFR(order.date_creation)}${estEnRetard ? '</span>' : ''}
          </td>
          <td data-col="statut"><span class="badge ${badge.class}">${badge.label}</span></td>
          <td style="text-align:center;">
            <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: ${nbPJ > 0 ? '#dbeafe' : '#f3f4f6'}; color: ${nbPJ > 0 ? '#1e40af' : '#9ca3af'}; border-radius: 12px; font-size: 12px; font-weight: 600;">
              📎 ${nbPJ}
            </span>
          </td>
          <td style="text-align:right; padding-right:24px;">
            <button class="btn-ghost" onclick="afficherDetailsCommande(${order.id})">👁️ Voir</button>
          </td>
        </tr>
      `;
    }).join('');

  } catch (error) {
    console.error('❌ Erreur chargement historique:', error);
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 40px; color: #e5484d;">
          <div style="font-size: 48px; margin-bottom: 12px;">❌</div>
          <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Erreur de chargement</div>
          <div style="font-size: 14px;">${error.message}</div>
          <div style="margin-top: 16px;">
            <button onclick="location.reload()" class="btn">🔄 Réessayer</button>
          </div>
        </td>
      </tr>
    `;
  }
}

ready(function() {
  // Charger les commandes d'abord
  loadHistoryOrders().then(() => {
    // Puis appliquer les filtres
    applyFilters();
  });

  /* -------------------- Filtres Historique -------------------- */
    const table        = document.getElementById('historyTable');
    const tbody        = table ? table.querySelector('tbody') : null;
    const statusSelect = document.getElementById('status');
    const globalSearch = document.getElementById('globalSearch');
    const dateFrom     = document.getElementById('dateFrom');
    const dateTo       = document.getElementById('dateTo');
    const btnExportCsv = document.getElementById('exportCsv');

    function parseISO(row){
      const cell = row.querySelector('[data-col="date"]');
      if(!cell) return null;
      const iso = cell.getAttribute('data-iso');
      return iso ? new Date(iso+'T00:00:00') : null;
    }

    function matchesStatus(row, wanted){
      if(!wanted) return true;
      const st = row.querySelector('[data-col="statut"]');
      if(!st) return true;
      return st.textContent.trim().toLowerCase().includes(wanted.trim().toLowerCase());
    }

    function matchesText(row, text){
      if(!text) return true;
      const hay = row.textContent.toLowerCase();
      return hay.includes(text.trim().toLowerCase());
    }

    function withinDates(row, fromVal, toVal){
      const d = parseISO(row);
      if(!d) return true;
      let ok = true;
      if(fromVal){ ok = ok && d >= new Date(fromVal+'T00:00:00'); }
      if(toVal){   ok = ok && d <= new Date(toVal+'T23:59:59'); }
      return ok;
    }

    function applyFilters(){
      if(!tbody) return;
      const s  = statusSelect ? statusSelect.value : '';
      const t2 = globalSearch ? globalSearch.value : '';
      const fromVal = dateFrom ? dateFrom.value : '';
      const toVal   = dateTo ? dateTo.value : '';

      const text = t2.trim();

      [...tbody.rows].forEach(row=>{
        const ok =
          matchesStatus(row, s) &&
          matchesText(row, text) &&
          withinDates(row, fromVal, toVal);
        row.style.display = ok ? '' : 'none';
      });
    }

    if(globalSearch) globalSearch.addEventListener('input', applyFilters);
    if(statusSelect) statusSelect.addEventListener('change', applyFilters);
    if(dateFrom)     dateFrom.addEventListener('change', applyFilters);
    if(dateTo)       dateTo.addEventListener('change', applyFilters);

    /* -------------------- Export CSV (lignes visibles) -------------------- */
    function exportVisibleCSV(){
      if(!table || !tbody) return;
      const rows = [];
      const headers = [...table.querySelectorAll('thead th')].map(th=>th.innerText.replace(/\s+/g,' ').trim());
      const headerTrimmed = headers.slice(0, headers.length - 1);
      rows.push(headerTrimmed.join(','));

      [...tbody.rows].forEach(tr=>{
        if(tr.style.display === 'none') return;
        const cells = [...tr.cells].slice(0, tr.cells.length - 1).map(td=>{
          const txt = td.innerText.replace(/\s+/g,' ').trim();
          const safe = `"${txt.replace(/"/g,'""')}"`;
          return safe;
        });
        rows.push(cells.join(','));
      });

      const blob = new Blob([rows.join('\n')], {type:'text/csv;charset=utf-8;'});
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url;
      const now = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
      a.download = `historique-${now}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
    if(btnExportCsv) btnExportCsv.addEventListener('click', exportVisibleCSV);
});
