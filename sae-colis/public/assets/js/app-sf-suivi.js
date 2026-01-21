/* ================================================================
   SAE-Colis - Page Suivi Commandes SF
   Suivi complet de toutes les commandes - CONNECTÉ À L'API
================================================================ */

ready(function() {
  console.log('Page Suivi Commandes - Chargement...');

  /* ========== VARIABLES GLOBALES ========== */
  let allOrders = [];
  let commandesFiltrees = [];
  let commandeSelectionnee = null;

  /* ========== CHARGEMENT INITIAL DES COMMANDES DEPUIS L'API ========== */
  async function loadOrders() {
    try {
      const response = await fetch('/sae-colis/api/orders.php?action=list');
      const data = await response.json();

      if (data.success) {
        allOrders = data.orders || [];
        commandesFiltrees = [...allOrders];
        updateKPI();
        loadTableau();
        console.log(`✅ ${allOrders.length} commandes chargées depuis l'API`);
      } else {
        console.error('Erreur chargement commandes:', data.error);
        showToast('❌ Erreur de chargement des commandes', 'error');
      }
    } catch (error) {
      console.error('Erreur fetch commandes:', error);
      showToast('❌ Erreur de connexion à l\'API', 'error');
    }
  }

  /* ========== CHARGEMENT KPI ========== */
  function updateKPI() {
    const total = commandesFiltrees.length;

    const enCours = commandesFiltrees.filter(c =>
      ['en_attente_validation', 'validee', 'en_attente_signature', 'signee', 'bc_envoye', 'expediee', 'recue_iut'].includes(c.statut)
    ).length;

    const livrees = commandesFiltrees.filter(c =>
      c.statut === 'livree' || c.statut === 'payee'
    ).length;

    const retards = commandesFiltrees.filter(c => c.statut === 'retard').length;

    const aPayer = commandesFiltrees.filter(c => c.statut === 'a_payer').length;

    document.getElementById('kpiTotal').textContent = total;
    document.getElementById('kpiEnCours').textContent = enCours;
    document.getElementById('kpiLivrees').textContent = livrees;
    document.getElementById('kpiRetards').textContent = retards;
    document.getElementById('kpiAPayer').textContent = aPayer;
  }

  /* ========== MAPPING STATUT → BADGE ========== */
  function getStatutBadge(statut) {
    const mapping = {
      'brouillon': { label: 'Brouillon', class: 'b-grey' },
      'en_attente_validation': { label: 'En attente validation', class: 'b-grey' },
      'validee': { label: 'Validée', class: 'b-blue' },
      'en_attente_signature': { label: 'En attente signature', class: 'b-grey' },
      'signee': { label: 'Signée', class: 'b-blue' },
      'bc_envoye': { label: 'BC envoyé', class: 'b-green' },
      'expediee': { label: 'Expédiée', class: 'b-blue' },
      'recue_iut': { label: 'Reçue IUT', class: 'b-blue' },
      'livree': { label: 'Livrée', class: 'b-green' },
      'a_payer': { label: 'À payer', class: 'b-blue' },
      'payee': { label: 'Payée', class: 'b-green' },
      'retard': { label: 'En retard', class: 'b-red' },
      'refusee': { label: 'Refusée', class: 'b-red' }
    };

    return mapping[statut] || { label: statut, class: 'b-grey' };
  }

  /* ========== CHARGEMENT TABLEAU ========== */
  function loadTableau() {
    const tbody = document.getElementById('tableBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (commandesFiltrees.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:40px; color:#999;">Aucune commande trouvée</td></tr>';
      return;
    }

    commandesFiltrees.forEach(cmd => {
      const tr = document.createElement('tr');
      const badge = getStatutBadge(cmd.statut);

      // Compter les pièces jointes réelles si disponibles
      const nbPJ = 0; // TODO: À implémenter côté API si nécessaire

      tr.innerHTML = `
        <td><strong>#BC-${cmd.id}</strong></td>
        <td>${cmd.demandeur_nom || 'N/A'}</td>
        <td>${cmd.departement || 'N/A'}</td>
        <td>${cmd.fournisseur_nom || 'N/A'}</td>
        <td><strong>${formatEuro(parseFloat(cmd.montant_ttc || 0))}</strong></td>
        <td>${formatDate(cmd.date_creation)}</td>
        <td><span class="badge ${badge.class}">${badge.label}</span></td>
        <td style="text-align:center;">
          ${genererBadgePiecesJointes(nbPJ)}
        </td>
        <td style="text-align:right; padding-right:16px;">
          <button class="btn-ghost btn-sm" data-id="${cmd.id}">Détails</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // Événements
    tbody.querySelectorAll('.btn-sm').forEach(btn => {
      btn.addEventListener('click', function() {
        const id = parseInt(this.getAttribute('data-id'));
        ouvrirModal(id);
      });
    });

    updateKPI();
  }

  /* ========== FILTRES ========== */
  function appliquerFiltres() {
    const filterStatut = document.getElementById('filterStatut').value;
    const filterDateDebut = document.getElementById('filterDateDebut').value;
    const filterDateFin = document.getElementById('filterDateFin').value;
    const filterDept = document.getElementById('filterDepartement').value.toLowerCase();

    commandesFiltrees = allOrders.filter(cmd => {
      // Filtre statut
      if (filterStatut && cmd.statut !== filterStatut) return false;

      // Filtre dates
      if (filterDateDebut && cmd.date_creation < filterDateDebut) return false;
      if (filterDateFin && cmd.date_creation > filterDateFin) return false;

      // Filtre département
      if (filterDept && (!cmd.departement || cmd.departement.toLowerCase() !== filterDept)) return false;

      return true;
    });

    loadTableau();
  }

  document.getElementById('filterStatut').addEventListener('change', appliquerFiltres);
  document.getElementById('filterDateDebut').addEventListener('change', appliquerFiltres);
  document.getElementById('filterDateFin').addEventListener('change', appliquerFiltres);
  document.getElementById('filterDepartement').addEventListener('change', appliquerFiltres);

  document.getElementById('btnResetFilters').addEventListener('click', () => {
    document.getElementById('filterStatut').value = '';
    document.getElementById('filterDateDebut').value = '';
    document.getElementById('filterDateFin').value = '';
    document.getElementById('filterDepartement').value = '';
    appliquerFiltres();
  });

  /* ========== EXPORT CSV ========== */
  document.getElementById('btnExport').addEventListener('click', () => {
    let csv = 'N° Commande;Demandeur;Département;Fournisseur;Montant TTC;Date création;Statut;PJ\n';
    commandesFiltrees.forEach(cmd => {
      const badge = getStatutBadge(cmd.statut);
      const nbPJ = 0; // TODO: À implémenter
      csv += `#BC-${cmd.id};${cmd.demandeur_nom || 'N/A'};${cmd.departement || 'N/A'};${cmd.fournisseur_nom || 'N/A'};${cmd.montant_ttc};${cmd.date_creation};${badge.label};${nbPJ}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `commandes_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    showToast('✅ Export CSV réussi', 'success');
  });

  /* ========== RECHERCHE ========== */
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', function() {
      const query = this.value.toLowerCase();
      const rows = document.querySelectorAll('#tableBody tr');

      rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(query)) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }

  /* ========== MODAL DÉTAILS ========== */
  async function ouvrirModal(id) {
    try {
      // Récupérer les détails complets de la commande depuis l'API
      const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${id}`);
      const data = await response.json();

      if (!data.success || !data.order) {
        showToast('❌ Erreur lors du chargement des détails', 'error');
        return;
      }

      commandeSelectionnee = data.order;
      const badge = getStatutBadge(commandeSelectionnee.statut);

      const modal = document.getElementById('modalDetails');
      const details = document.getElementById('modalCommandeDetails');

      // Afficher/cacher les boutons d'action selon le statut
      const btnEnvoyerBC = document.getElementById('btnEnvoyerBCFournisseur');
      const btnRelancer = document.getElementById('btnRelancerFournisseur');
      const btnBonAchat = document.getElementById('btnEnvoyerBonAchat');

      // Bouton "Envoyer BC au fournisseur" visible uniquement si statut = signee
      if (btnEnvoyerBC) {
        if (commandeSelectionnee.statut === 'signee') {
          btnEnvoyerBC.style.display = 'inline-block';
        } else {
          btnEnvoyerBC.style.display = 'none';
        }
      }

      // Bouton "Relancer fournisseur" visible si statut = signee, bc_envoye ou expediee
      if (btnRelancer) {
        const statutsRelance = ['signee', 'bc_envoye', 'expediee'];
        if (statutsRelance.includes(commandeSelectionnee.statut)) {
          btnRelancer.style.display = 'inline-block';
        } else {
          btnRelancer.style.display = 'none';
        }
      }

      // Bouton "Envoyer bon d'achat" visible uniquement si statut = livree
      if (btnBonAchat) {
        if (commandeSelectionnee.statut === 'livree') {
          btnBonAchat.style.display = 'inline-block';
        } else {
          btnBonAchat.style.display = 'none';
        }
      }

      // Afficher les détails de la commande
      details.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 20px; padding: 16px; background: #f8f9fa; border-radius: 8px;">
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">N° Commande</div>
            <div style="font-weight: 600;">#BC-${commandeSelectionnee.id}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Demandeur</div>
            <div style="font-weight: 600;">${commandeSelectionnee.demandeur_nom || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Département</div>
            <div style="font-weight: 600;">${commandeSelectionnee.departement || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Fournisseur</div>
            <div style="font-weight: 600;">${commandeSelectionnee.fournisseur_nom || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Montant TTC</div>
            <div style="font-weight: 600; color: var(--accent); font-size: 18px;">${formatEuro(parseFloat(commandeSelectionnee.montant_ttc || 0))}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Statut actuel</div>
            <span class="badge ${badge.class}">${badge.label}</span>
          </div>
        </div>

        <div style="margin-top: 16px;">
          <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Description</div>
          <div style="padding: 12px; background: white; border: 1px solid #e5e7eb; border-radius: 6px;">
            ${commandeSelectionnee.description || 'Aucune description'}
          </div>
        </div>
      `;

      // Charger les pièces jointes
      chargerPiecesJointes(commandeSelectionnee.id);

      modal.removeAttribute('hidden');
    } catch (error) {
      console.error('Erreur ouverture modal:', error);
      showToast('❌ Erreur lors du chargement des détails', 'error');
    }
  }

  function fermerModal() {
    document.getElementById('modalDetails').setAttribute('hidden', '');
    commandeSelectionnee = null;
  }

  document.getElementById('btnCloseModal').addEventListener('click', fermerModal);
  document.getElementById('btnFermer').addEventListener('click', fermerModal);

  /* ========== CHARGEMENT DES PIÈCES JOINTES ========== */
  async function chargerPiecesJointes(orderId) {
    try {
      const response = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${orderId}`);
      const data = await response.json();

      const container = document.getElementById('piecesJointes');
      if (!container) return;

      if (!data.success || !data.attachments || data.attachments.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: #999;">Aucune pièce jointe</div>';
        return;
      }

      // Afficher les pièces jointes
      container.innerHTML = data.attachments.map(pj => {
        const icon = pj.type_mime.includes('pdf') ? '📄' : '🖼️';
        const tailleMo = (pj.taille_octets / (1024 * 1024)).toFixed(2);
        const dateAjout = formatDate(pj.date_ajout);

        return `
          <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: white; border: 1px solid #e5e7eb; border-radius: 8px; margin-bottom: 8px;">
            <div style="font-size: 32px;">${icon}</div>
            <div style="flex: 1;">
              <div style="font-weight: 600; color: #1E2A52;">${pj.nom_fichier}</div>
              <div style="font-size: 13px; color: #666; margin-top: 4px;">
                ${pj.categorie} • ${tailleMo} Mo • Ajouté le ${dateAjout}
                ${pj.ajoute_par_nom ? ` par ${pj.ajoute_par_nom} ${pj.ajoute_par_prenom || ''}` : ''}
              </div>
            </div>
            <a href="/sae-colis/uploads/${pj.chemin_fichier}" target="_blank" class="btn btn-sm" style="flex-shrink: 0;">
              👁️ Voir
            </a>
          </div>
        `;
      }).join('');

    } catch (error) {
      console.error('Erreur chargement pièces jointes:', error);
      const container = document.getElementById('piecesJointes');
      if (container) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: #EF4444;">Erreur de chargement</div>';
      }
    }
  }

  // Actions rapides - Envoyer BC au fournisseur
  document.getElementById('btnEnvoyerBCFournisseur').addEventListener('click', async () => {
    if (!commandeSelectionnee) return;

    if (commandeSelectionnee.statut !== 'signee') {
      alert('⚠️ Le BC doit être signé avant de pouvoir être envoyé au fournisseur.');
      return;
    }

    if (!confirm(`📧 Envoyer le BC au fournisseur ${commandeSelectionnee.fournisseur_nom} pour la commande #BC-${commandeSelectionnee.id} ?\n\nLe bon de commande signé sera envoyé par email.`)) {
      return;
    }

    try {
      const response = await fetch('/sae-colis/api/send-email.php?action=send-bc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: commandeSelectionnee.id })
      });

      const data = await response.json();

      if (data.success) {
        showToast(`✅ BC envoyé avec succès à ${data.email || commandeSelectionnee.fournisseur_nom}`, 'success');
        fermerModal();
        await loadOrders(); // Recharger les données
      } else {
        throw new Error(data.error || 'Erreur lors de l\'envoi du BC');
      }
    } catch (error) {
      console.error('Erreur envoi BC:', error);
      alert(`❌ Erreur lors de l'envoi du BC:\n\n${error.message}`);
    }
  });

  // Actions rapides - Relancer le fournisseur
  document.getElementById('btnRelancerFournisseur').addEventListener('click', async () => {
    if (!commandeSelectionnee) return;

    // Vérifier que le BC a été signé (on peut relancer dès qu'il est signé)
    const statutsAutorisesRelance = ['signee', 'bc_envoye', 'expediee'];
    if (!statutsAutorisesRelance.includes(commandeSelectionnee.statut)) {
      alert('⚠️ Le BC doit être signé avant de pouvoir relancer le fournisseur.');
      return;
    }

    if (!confirm(`🔔 Envoyer un email de relance au fournisseur ${commandeSelectionnee.fournisseur_nom} pour la commande #BC-${commandeSelectionnee.id} ?\n\nUn email de rappel sera envoyé.`)) {
      return;
    }

    try {
      // Appel API pour envoyer la relance
      const response = await fetch('/sae-colis/api/send-email.php?action=relance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: commandeSelectionnee.id })
      });

      if (response.ok) {
        showToast('✅ Email de relance envoyé au fournisseur', 'success');
        await loadOrders(); // Recharger les données
      } else {
        throw new Error('Erreur serveur lors de l\'envoi de la relance');
      }
    } catch (error) {
      console.error('Erreur envoi relance:', error);
      showToast('❌ Erreur lors de l\'envoi de la relance', 'error');
    }
  });

  /* ========== HELPERS ========== */
  function formatEuro(montant) {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant);
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return date.toLocaleDateString('fr-FR', options);
  }

  function genererBadgePiecesJointes(nbPJ) {
    if (nbPJ === 0) {
      return '<span style="color: #999; font-size: 12px;">—</span>';
    }
    return `<span style="display: inline-block; padding: 4px 8px; background: #E0F2FE; color: #0369A1; border-radius: 12px; font-size: 12px; font-weight: 600;">📎 ${nbPJ}</span>`;
  }

  function showToast(message, type) {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed; top: 20px; right: 20px;
      background: ${type === 'success' ? '#2BAE66' : '#EF4444'};
      color: white; padding: 16px 24px; border-radius: 8px;
      font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,.3);
      z-index: 9999; animation: slideIn 0.3s ease;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  /* ========== MODAL BON D'ACHAT (uniquement si livré) ========== */
  const modalBonAchat = document.getElementById('modalBonAchat');
  const btnCloseBonAchat = document.getElementById('btnCloseModalBonAchat');
  const btnAnnulerBonAchat = document.getElementById('btnAnnulerBonAchat');
  const btnConfirmerBonAchat = document.getElementById('btnConfirmerBonAchat');
  const btnEnvoyerBonAchat = document.getElementById('btnEnvoyerBonAchat');

  function fermerModalBonAchat() {
    if (modalBonAchat) {
      modalBonAchat.hidden = true;
      document.getElementById('fileBonAchat').value = '';
      document.getElementById('commentaireBonAchat').value = '';
    }
  }

  function ouvrirModalBonAchat() {
    if (!commandeSelectionnee) return;

    // Remplir le résumé
    const resume = document.getElementById('bonAchatResume');
    if (resume) {
      resume.innerHTML = `
        <div><strong>N° Commande:</strong> #BC-${commandeSelectionnee.id}</div>
        <div><strong>Fournisseur:</strong> ${commandeSelectionnee.fournisseur_nom || 'N/A'}</div>
        <div><strong>Montant TTC:</strong> ${formatCurrency(commandeSelectionnee.montant_ttc)}</div>
      `;
    }

    if (modalBonAchat) {
      modalBonAchat.hidden = false;
    }
  }

  // Event listeners pour le modal bon d'achat
  if (btnCloseBonAchat) {
    btnCloseBonAchat.addEventListener('click', fermerModalBonAchat);
  }
  if (btnAnnulerBonAchat) {
    btnAnnulerBonAchat.addEventListener('click', fermerModalBonAchat);
  }

  // Event listener pour ouvrir le modal (uniquement si livré)
  if (btnEnvoyerBonAchat) {
    btnEnvoyerBonAchat.addEventListener('click', () => {
      if (!commandeSelectionnee) return;

      // Vérifier que la commande est bien livrée
      if (commandeSelectionnee.statut !== 'livree') {
        alert('⚠️ Le bon d\'achat ne peut être envoyé que pour une commande livrée.');
        return;
      }

      ouvrirModalBonAchat();
    });
  }

  // Confirmer l'envoi du bon d'achat
  if (btnConfirmerBonAchat) {
    btnConfirmerBonAchat.addEventListener('click', async () => {
      const fileInput = document.getElementById('fileBonAchat');
      const commentaire = document.getElementById('commentaireBonAchat').value;

      if (!fileInput.files || fileInput.files.length === 0) {
        alert('⚠️ Veuillez sélectionner un fichier.');
        return;
      }

      const file = fileInput.files[0];

      // Vérifier la taille (max 10 Mo)
      if (file.size > 10 * 1024 * 1024) {
        alert('⚠️ Le fichier est trop volumineux (max 10 Mo).');
        return;
      }

      // Vérifier le type de fichier
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        alert('⚠️ Format de fichier non autorisé. Utilisez PDF, JPG ou PNG.');
        return;
      }

      // Préparer le FormData
      const formData = new FormData();
      formData.append('file', file);
      formData.append('order_id', commandeSelectionnee.id);
      formData.append('type', 'bon_achat');
      formData.append('commentaire', commentaire);

      // Afficher un loader
      btnConfirmerBonAchat.disabled = true;
      btnConfirmerBonAchat.textContent = '⏳ Envoi en cours...';

      try {
        const response = await fetch('/sae-colis/api/attachments.php?action=upload', {
          method: 'POST',
          body: formData
        });

        const data = await response.json();

        if (data.success) {
          showToast('✅ Bon d\'achat envoyé avec succès', 'success');
          fermerModalBonAchat();
          fermerModal();
          loadOrders(); // Recharger pour mettre à jour
        } else {
          throw new Error(data.error || 'Erreur lors de l\'envoi');
        }
      } catch (error) {
        console.error('Erreur upload bon d\'achat:', error);
        alert('❌ Erreur lors de l\'envoi du bon d\'achat: ' + error.message);
      } finally {
        btnConfirmerBonAchat.disabled = false;
        btnConfirmerBonAchat.innerHTML = '📤 Envoyer le bon d\'achat';
      }
    });
  }

  /* ========== CHARGEMENT INITIAL ========== */
  loadOrders();

  console.log('✅ Page Suivi Commandes chargée avec succès - CONNECTÉE À L\'API');
});
