<?php
session_start();

// Si déjà connecté, rediriger selon le rôle
if (isset($_SESSION['user_id'])) {
    $role = $_SESSION['user_role'];
    $redirects = [
        'agent' => 'agent/index.html',
        'sf' => 'sf/index.html',
        'directeur' => 'directeur/index.html',
        'crit' => 'crit/index.html',
        'superadmin' => 'superadmin/index.html'
    ];
    header('Location: ' . ($redirects[$role] ?? 'agent/index.html'));
    exit;
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Connexion — SAE-Colis</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: 'Inter', sans-serif;
      background: linear-gradient(135deg, #1E2A52 0%, #3A6CF0 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .login-card {
      background: white;
      border-radius: 16px;
      padding: 40px;
      width: 100%;
      max-width: 420px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    .logo-section {
      text-align: center;
      margin-bottom: 32px;
    }
    .logo-section img {
      max-width: 180px;
      margin-bottom: 16px;
    }
    h1 {
      color: #1E2A52;
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .subtitle {
      color: #64748b;
      font-size: 14px;
      margin-bottom: 32px;
    }
    .form-group {
      margin-bottom: 20px;
    }
    label {
      display: block;
      color: #1E2A52;
      font-weight: 600;
      font-size: 14px;
      margin-bottom: 8px;
    }
    input {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid #e2e8f0;
      border-radius: 8px;
      font-size: 15px;
      font-family: 'Inter', sans-serif;
      transition: border-color 0.2s;
    }
    input:focus {
      outline: none;
      border-color: #3A6CF0;
    }
    .btn {
      width: 100%;
      padding: 14px;
      background: #3A6CF0;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn:hover {
      background: #2952cc;
    }
    .btn:disabled {
      background: #94a3b8;
      cursor: not-allowed;
    }
    .error-msg {
      background: #fee;
      color: #c33;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 14px;
      display: none;
    }
    .success-msg {
      background: #efe;
      color: #2a2;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 14px;
      display: none;
    }
    .test-accounts {
      margin-top: 24px;
      padding-top: 24px;
      border-top: 1px solid #e2e8f0;
    }
    .test-accounts h3 {
      font-size: 13px;
      color: #64748b;
      margin-bottom: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .test-accounts ul {
      list-style: none;
    }
    .test-accounts li {
      font-size: 13px;
      color: #64748b;
      margin-bottom: 6px;
      padding-left: 8px;
    }
  </style>
</head>
<body>
  <div class="login-card">
    <div class="logo-section">
      <img src="assets/img/logo.png" alt="Université Sorbonne Paris Nord">
      <h1>SAE-Colis</h1>
      <div class="subtitle">Gestion des commandes et colis</div>
    </div>

    <div id="errorMsg" class="error-msg"></div>
    <div id="successMsg" class="success-msg"></div>

    <form id="loginForm">
      <div class="form-group">
        <label for="email">Adresse email</label>
        <input type="email" id="email" name="email" placeholder="prenom.nom@univ-paris13.fr" required>
      </div>
      <div class="form-group">
        <label for="password">Mot de passe</label>
        <input type="password" id="password" name="password" placeholder="••••••••" required>
      </div>
      <button type="submit" class="btn" id="btnLogin">Se connecter</button>
    </form>

    <div class="test-accounts">
      <h3>Comptes de test</h3>
      <ul>
        <li>Agent : franck.butelle@univ-paris13.fr</li>
        <li>SF : marie.dubois@univ-paris13.fr</li>
        <li>Directeur : laurent.petit@univ-paris13.fr</li>
        <li>CRIT : sophie.bernard@univ-paris13.fr</li>
        <li>Admin : admin@univ-paris13.fr</li>
        <li><strong>MDP : Test@2025</strong></li>
      </ul>
    </div>
  </div>

  <script>
    const form = document.getElementById('loginForm');
    const btnLogin = document.getElementById('btnLogin');
    const errorMsg = document.getElementById('errorMsg');
    const successMsg = document.getElementById('successMsg');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;

      errorMsg.style.display = 'none';
      successMsg.style.display = 'none';
      btnLogin.disabled = true;
      btnLogin.textContent = 'Connexion...';

      try {
        const response = await fetch('../api/auth.php?action=login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (data.success) {
          successMsg.textContent = 'Connexion réussie ! Redirection...';
          successMsg.style.display = 'block';

          // Redirection selon le rôle
          const redirects = {
            'agent': 'agent/index.html',
            'sf': 'sf/index.html',
            'directeur': 'directeur/index.html',
            'crit': 'crit/index.html',
            'superadmin': 'superadmin/index.html'
          };

          setTimeout(() => {
            window.location.href = redirects[data.user.role] || 'agent/index.html';
          }, 800);
        } else {
          errorMsg.textContent = data.error || 'Erreur de connexion';
          errorMsg.style.display = 'block';
          btnLogin.disabled = false;
          btnLogin.textContent = 'Se connecter';
        }
      } catch (error) {
        errorMsg.textContent = 'Erreur de connexion au serveur';
        errorMsg.style.display = 'block';
        btnLogin.disabled = false;
        btnLogin.textContent = 'Se connecter';
      }
    });
  </script>
</body>
</html>
