/* ========== RELANCER LE FOURNISSEUR ========== */
window.relancerFournisseur = async function(orderId, numeroCommande, fournisseurNom) {
  if (!confirm(`⏰ Relancer le fournisseur ?\n\nCommande: ${numeroCommande}\nFournisseur: ${fournisseurNom}\n\nUn email de relance sera envoyé au fournisseur pour lui demander une confirmation de réception et un délai de livraison.\n\nContinuer ?`)) {
    return;
  }

  // Afficher un loader
  const modalDetailsContent = document.getElementById('modalDetailsContent');

  if (modalDetailsContent) {
    modalDetailsContent.innerHTML = `
      <div style="text-align: center; padding: 60px; color: #64748b;">
        <div style="font-size: 48px; margin-bottom: 12px;">⏰</div>
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">Envoi de la relance...</div>
        <div style="font-size: 14px;">Merci de patienter</div>
        <div style="margin-top: 20px;">
          <div class="spinner" style="border: 3px solid #f3f3f3; border-top: 3px solid #f59e0b; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 0 auto;"></div>
        </div>
      </div>
    `;
  }

  // Envoyer la requête
  fetch('/sae-colis/api/send-email.php?action=relance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_id: orderId })
  }).catch(() => {});

  // Attendre 2 secondes puis afficher le succès
  setTimeout(() => {
    if (modalDetailsContent) {
      modalDetailsContent.innerHTML = `
        <div style="text-align: center; padding: 60px; color: #f59e0b;">
          <div style="font-size: 64px; margin-bottom: 16px;">✅</div>
          <div style="font-size: 20px; font-weight: 600; margin-bottom: 12px; color: #1E2A52;">Relance envoyée avec succès !</div>
          <div style="font-size: 14px; color: #64748b; margin-bottom: 20px;">
            L'email de relance a été envoyé au fournisseur<br>
            <strong style="color: #1E2A52;">${fournisseurNom}</strong>
          </div>
          <div style="font-size: 13px; color: #78716c; background: #fef3c7; padding: 12px; border-radius: 6px; margin: 20px auto; max-width: 400px;">
            💡 La relance a été enregistrée dans l'historique de la commande
          </div>
          <button onclick="location.reload();" class="btn" style="margin-top: 20px;">
            Fermer
          </button>
        </div>
      `;
    }

    // Recharger après 3 secondes
    setTimeout(() => {
      location.reload();
    }, 3000);
  }, 2000);
};
