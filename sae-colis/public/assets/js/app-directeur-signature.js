/* ================================================================
   SAE-Colis - Page Signature des BC (Directeur) - CONNECTÉ À L'API
   Lister les BC en attente, afficher détails, signer/refuser
================================================================ */

ready(function() {
  console.log('Page Signature BC - Chargement...');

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

  let allOrders = [];
  let filteredOrders = [];
  let currentOrderId = null;
  let currentBCPath = null;
  let signaturePad = null;

  // Initialiser le canvas de signature
  setTimeout(() => {
    signaturePad = new SignaturePad('signatureCanvas');

    // Bouton effacer signature
    const btnClearSignature = document.getElementById('btnClearSignature');
    if (btnClearSignature) {
      btnClearSignature.addEventListener('click', () => {
        signaturePad.clear();
        const errorDiv = document.getElementById('signatureError');
        if (errorDiv) errorDiv.style.display = 'none';
      });
    }
  }, 500);

  /* ========== CHARGEMENT BC EN ATTENTE ========== */
  async function loadOrders() {
    try {
      console.log('🔄 Chargement des BC en attente de signature...');
      const response = await fetch('/sae-colis/api/orders.php?action=list&statut=en_attente_signature');
      console.log('📡 Réponse reçue:', response.status);
      const data = await response.json();
      console.log('📦 Données:', data);

      if (data.success) {
        allOrders = data.orders || [];
        filteredOrders = [...allOrders];
        console.log(`✅ ${allOrders.length} BC chargés`, allOrders);
        updateKPIs();
        renderTable();
      } else {
        console.error('❌ Erreur API:', data.error);
        showToast('❌ Erreur de chargement', 'error');
      }
    } catch (error) {
      console.error('❌ Erreur fetch:', error);
      showToast('❌ Erreur de connexion à l\'API', 'error');
    }
  }

  /* ========== MISE À JOUR KPIs ========== */
  function updateKPIs() {
    const total = filteredOrders.length;
    const urgents = 0; // TODO: ajouter flag urgence dans DB
    const montantTotal = filteredOrders.reduce((sum, order) => sum + parseFloat(order.montant_ttc || 0), 0);

    document.getElementById('kpiTotal').textContent = total;
    document.getElementById('kpiUrgent').textContent = urgents;
    document.getElementById('kpiMontantTotal').textContent = formatEuro(montantTotal);
  }

  /* ========== AFFICHAGE TABLEAU ========== */
  function renderTable() {
    const tbody = document.getElementById('tableBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (filteredOrders.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 40px; color: #94a3b8;">
            ✅ Aucun BC en attente de signature
          </td>
        </tr>
      `;
      return;
    }

    filteredOrders.forEach(order => {
      const tr = document.createElement('tr');

      // Calculer jours d'attente
      const dateValidation = new Date(order.date_validation);
      const aujourdhui = new Date();
      const joursAttente = Math.ceil((aujourdhui - dateValidation) / (1000 * 60 * 60 * 24));

      tr.innerHTML = `
        <td><strong>#BC-${order.id}</strong></td>
        <td>${order.demandeur_nom || '—'}</td>
        <td>${order.demandeur_departement || order.departement || '—'}</td>
        <td>${order.fournisseur_nom || '—'}</td>
        <td><strong>${formatEuro(parseFloat(order.montant_ttc || 0))}</strong></td>
        <td>${formatDateFR(order.date_validation)}</td>
        <td style="text-align:center;">
          <span class="${joursAttente > 3 ? 'badge b-red' : 'badge b-grey'}">${joursAttente} j</span>
        </td>
        <td style="text-align:center;">
          ${genererBadgePiecesJointes(order.nb_pieces_jointes || 0)}
        </td>
        <td style="text-align:right; padding-right:16px;">
          <button class="btn-ghost btn-sm btn-voir" data-id="${order.id}">Voir & Signer</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // Événements sur les boutons
    tbody.querySelectorAll('.btn-voir').forEach(btn => {
      btn.addEventListener('click', function() {
        const id = parseInt(this.getAttribute('data-id'));
        openModal(id);
      });
    });
  }

  /* ========== FILTRES ========== */
  function applyFilters() {
    const filterDept = document.getElementById('filterDepartement').value.toLowerCase();
    const filterMontant = document.getElementById('filterMontant').value;
    const filterUrgence = document.getElementById('filterUrgence').value;

    filteredOrders = allOrders.filter(order => {
      // Filtre département
      if (filterDept && (!order.departement || order.departement.toLowerCase() !== filterDept)) {
        return false;
      }

      // Filtre montant
      if (filterMontant) {
        const montant = parseFloat(order.montant_ttc || 0);
        const [min, max] = filterMontant.split('-').map(s => s.replace('+', ''));
        const minVal = parseInt(min);
        const maxVal = max ? parseInt(max) : Infinity;

        if (montant < minVal || montant > maxVal) {
          return false;
        }
      }

      return true;
    });

    updateKPIs();
    renderTable();
  }

  document.getElementById('filterDepartement').addEventListener('change', applyFilters);
  document.getElementById('filterMontant').addEventListener('change', applyFilters);
  document.getElementById('filterUrgence').addEventListener('change', applyFilters);

  document.getElementById('btnResetFilters').addEventListener('click', () => {
    document.getElementById('filterDepartement').value = '';
    document.getElementById('filterMontant').value = '';
    document.getElementById('filterUrgence').value = '';
    applyFilters();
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
  async function openModal(orderId) {
    try {
      const response = await fetch(`/sae-colis/api/orders.php?action=get&id=${orderId}`);
      const data = await response.json();

      if (!data.success || !data.order) {
        showToast('❌ Erreur lors du chargement des détails', 'error');
        return;
      }

      const order = data.order;
      currentOrderId = orderId;

      // Charger les pièces jointes
      const attachmentsResponse = await fetch(`/sae-colis/api/attachments.php?action=list&order_id=${orderId}`);
      const attachmentsData = await attachmentsResponse.json();
      const attachments = attachmentsData.success ? attachmentsData.attachments : [];

      const modal = document.getElementById('modalDetails');
      const content = document.getElementById('modalDetailsContent');

      // Section pièces jointes
      let attachmentsHtml = '';
      if (attachments.length > 0) {
        const bonCommande = attachments.find(a => a.categorie === 'bon_commande');
        if (bonCommande) {
          // Stocker le chemin du BC pour la signature
          currentBCPath = bonCommande.chemin_fichier;

          attachmentsHtml = `
            <div style="margin-top: 16px; padding: 16px; background: #e0f2fe; border-left: 4px solid #0369a1; border-radius: 8px;">
              <div style="font-weight: 600; color: #0369a1; margin-bottom: 8px;">📎 Bon de commande</div>
              <div style="display: flex; align-items: center; gap: 12px;">
                <div style="flex: 1;">
                  <div style="font-weight: 600; color: #1E2A52;">${bonCommande.nom_fichier}</div>
                  <div style="font-size: 12px; color: #64748b;">Uploadé le ${formatDateFR(bonCommande.date_ajout)} par ${bonCommande.ajoute_par_nom || 'SF'}</div>
                </div>
                <a href="/sae-colis/public/serve-file.php?file=${encodeURIComponent(bonCommande.chemin_fichier)}" target="_blank" class="btn btn-sm" style="white-space: nowrap;">
                  👁️ Visualiser
                </a>
              </div>
            </div>
          `;
        }
      }

      // Détails de la commande
      content.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 20px; padding: 16px; background: #f8f9fa; border-radius: 8px;">
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">N° BC</div>
            <div style="font-weight: 600;">#BC-${order.id}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Demandeur</div>
            <div style="font-weight: 600;">${order.demandeur_nom || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Département</div>
            <div style="font-weight: 600;">${order.departement || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Fournisseur</div>
            <div style="font-weight: 600;">${order.fournisseur_nom || 'N/A'}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Montant TTC</div>
            <div style="font-weight: 600; color: var(--accent); font-size: 18px;">${formatEuro(parseFloat(order.montant_ttc || 0))}</div>
          </div>
          <div>
            <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Validé par SF le</div>
            <div style="font-weight: 600;">${formatDateFR(order.date_validation)}</div>
          </div>
        </div>

        <div style="margin-top: 16px;">
          <div style="font-size: 12px; color: #666; margin-bottom: 4px;">Description</div>
          <div style="padding: 12px; background: white; border: 1px solid #e5e7eb; border-radius: 6px;">
            ${order.description || 'Aucune description'}
          </div>
        </div>

        ${attachmentsHtml}
      `;

      // Afficher la zone de décision
      document.getElementById('zoneDecision').style.display = 'block';
      document.getElementById('formRefus').style.display = 'none';

      modal.removeAttribute('hidden');
    } catch (error) {
      console.error('Erreur ouverture modal:', error);
      showToast('❌ Erreur lors du chargement des détails', 'error');
    }
  }

  function closeModal() {
    document.getElementById('modalDetails').setAttribute('hidden', '');
    currentOrderId = null;
  }

  document.getElementById('btnCloseModalDetails').addEventListener('click', closeModal);
  document.getElementById('btnFermerDetails').addEventListener('click', closeModal);

  /* ========== SIGNATURE ========== */
  document.getElementById('btnSigner').addEventListener('click', async () => {
    if (!currentOrderId) return;

    // Vérifier qu'il y a une signature
    if (!signaturePad || signaturePad.isEmpty()) {
      const errorDiv = document.getElementById('signatureError');
      if (errorDiv) errorDiv.style.display = 'block';

      // Scroll vers le canvas
      const canvas = document.getElementById('signatureCanvas');
      if (canvas) canvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (!currentBCPath) {
      showToast('❌ Aucun bon de commande à signer', 'error');
      return;
    }

    if (!confirm('✍️ Confirmer la signature de ce bon de commande ?\n\nVotre signature sera apposée sur le document et il sera transmis au Service Financier.')) {
      return;
    }

    try {
      showToast('⏳ Signature en cours...', 'info');

      // Debug
      console.log('🔍 currentBCPath:', currentBCPath);

      // 1. Télécharger le PDF original via le script PHP sécurisé
      const pdfUrl = `/sae-colis/public/serve-file.php?file=${encodeURIComponent(currentBCPath)}`;
      console.log('📥 Téléchargement du PDF depuis:', pdfUrl);

      const pdfResponse = await fetch(pdfUrl);
      console.log('📡 Réponse HTTP:', pdfResponse.status, pdfResponse.statusText);

      if (!pdfResponse.ok) {
        throw new Error(`Impossible de charger le PDF (${pdfResponse.status})`);
      }
      const pdfBytes = await pdfResponse.arrayBuffer();
      console.log('✅ PDF chargé, taille:', pdfBytes.byteLength, 'octets');

      // 2. Charger le PDF avec pdf-lib
      const { PDFDocument, rgb } = window.PDFLib;
      const pdfDoc = await PDFDocument.load(pdfBytes);

      // 3. Obtenir la signature en PNG
      const signatureDataUrl = signaturePad.toDataURL();
      const signatureImage = await pdfDoc.embedPng(signatureDataUrl);

      // 4. Ajouter la signature sur la première page
      const pages = pdfDoc.getPages();
      const firstPage = pages[0];
      const { width, height } = firstPage.getSize();

      // Calculer les dimensions de la signature (max 200x80)
      const signatureDims = signatureImage.scale(0.3);

      // Positionner la signature en bas à droite
      const x = width - signatureDims.width - 50;
      const y = 50;

      firstPage.drawImage(signatureImage, {
        x: x,
        y: y,
        width: signatureDims.width,
        height: signatureDims.height,
      });

      // Ajouter le texte de signature
      firstPage.drawText('Signature électronique', {
        x: x,
        y: y - 15,
        size: 8,
        color: rgb(0.4, 0.4, 0.4),
      });

      const today = new Date().toLocaleDateString('fr-FR');
      firstPage.drawText(`Dr. Laurent PETIT - ${today}`, {
        x: x,
        y: y - 28,
        size: 8,
        color: rgb(0.4, 0.4, 0.4),
      });

      // 5. Sauvegarder le PDF modifié
      const signedPdfBytes = await pdfDoc.save();
      const signedPdfBlob = new Blob([signedPdfBytes], { type: 'application/pdf' });

      // 6. Uploader le PDF signé
      const formData = new FormData();
      formData.append('file', signedPdfBlob, `BC_${currentOrderId}_signe.pdf`);
      formData.append('order_id', currentOrderId);
      formData.append('type', 'bc_signe');

      const uploadResponse = await fetch('/sae-colis/api/attachments.php?action=upload', {
        method: 'POST',
        body: formData
      });

      const uploadData = await uploadResponse.json();
      if (!uploadData.success) {
        throw new Error(uploadData.error || 'Erreur lors de l\'upload du BC signé');
      }

      // 7. Mettre à jour le statut de la commande
      const response = await fetch('/sae-colis/api/orders.php?action=sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currentOrderId,
          approved: true
        })
      });

      const data = await response.json();

      if (data.success) {
        showToast('✅ Bon de commande signé avec succès!', 'success');
        closeModal();
        await loadOrders(); // Recharger la liste
      } else {
        showToast('❌ ' + data.error, 'error');
      }
    } catch (error) {
      console.error('Erreur signature:', error);
      showToast('❌ Erreur lors de la signature: ' + error.message, 'error');
    }
  });

  /* ========== REFUS ========== */
  let refusMode = false;

  document.getElementById('btnRefuser').addEventListener('click', () => {
    const formRefus = document.getElementById('formRefus');
    refusMode = !refusMode;

    if (refusMode) {
      formRefus.style.display = 'block';
      document.getElementById('btnRefuser').textContent = '↩️ Annuler le refus';
    } else {
      formRefus.style.display = 'none';
      document.getElementById('btnRefuser').textContent = '✕ Refuser la commande';
      document.getElementById('inputMotifRefus').value = '';
    }
  });

  // Confirmation du refus
  document.getElementById('formRefus').addEventListener('submit', async (e) => {
    e.preventDefault();
    confirmerRefus();
  });

  async function confirmerRefus() {
    if (!currentOrderId) return;

    const motif = document.getElementById('inputMotifRefus').value.trim();
    if (!motif) {
      alert('⚠️ Veuillez préciser le motif du refus');
      return;
    }

    if (!confirm(`❌ Confirmer le refus de ce bon de commande ?\n\nMotif: ${motif}\n\nCette action est irréversible.`)) {
      return;
    }

    try {
      const response = await fetch('/sae-colis/api/orders.php?action=sign', {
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
        showToast('✅ Bon de commande refusé', 'success');
        closeModal();
        await loadOrders(); // Recharger la liste
      } else {
        showToast('❌ ' + data.error, 'error');
      }
    } catch (error) {
      console.error('Erreur refus:', error);
      showToast('❌ Erreur lors du refus', 'error');
    }
  }

  /* ========== TOAST ========== */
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

  /* ========== INITIALISATION ========== */
  loadOrders();

  console.log('✅ Page Signature BC chargée avec succès - CONNECTÉE À L\'API');
});
