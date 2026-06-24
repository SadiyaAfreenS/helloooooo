/*
  Social Network Friend Recommendation Using Graphs
  Authentication Handler Script (auth.js)
*/

const API_BASE = '/api/auth';

// Helper to get token
function getToken() {
  return localStorage.getItem('token');
}

// Helper to get authorization headers
function getAuthHeaders() {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    'Authorization': token ? `Bearer ${token}` : ''
  };
}

// Redirect helpers
function redirectToLogin() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'login.html';
}

function redirectToDashboard() {
  window.location.href = 'dashboard.html';
}

// Logout execution
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'index.html';
}

// Display alert messages on forms
function showAlert(text, isSuccess = false) {
  const banner = document.getElementById('alert-banner');
  const alertText = document.getElementById('alert-text');
  if (banner && alertText) {
    alertText.innerText = text;
    banner.style.display = 'flex';
    if (isSuccess) {
      banner.className = 'alert alert-success';
    } else {
      banner.className = 'alert alert-danger';
    }
  }
}

// Validate auth state on page load
document.addEventListener('DOMContentLoaded', () => {
  const path = window.location.pathname;
  const page = path.substring(path.lastIndexOf('/') + 1);
  const token = getToken();

  // Route protection
  if (page === 'dashboard.html') {
    if (!token) {
      redirectToLogin();
    } else {
      fetchCurrentUser();
    }
  } else if (page === 'login.html' || page === 'register.html') {
    if (token) {
      redirectToDashboard();
    }
    
    // Login form submission handler
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const usernameOrEmail = document.getElementById('usernameOrEmail').value;
        const password = document.getElementById('password').value;

        try {
          const res = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernameOrEmail, password })
          });

          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.msg || 'Login failed');
          }

          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));
          redirectToDashboard();
        } catch (err) {
          showAlert(err.message);
        }
      });
    }

    // Register form submission handler
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('name').value;
        const username = document.getElementById('username').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
          const res = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, username, email, password })
          });

          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.msg || 'Registration failed');
          }

          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));
          redirectToDashboard();
        } catch (err) {
          showAlert(err.message);
        }
      });
    }
  }

  // Bind logout click
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
});

// Fetch details for logged-in user and render in navbar/sidebar
async function fetchCurrentUser() {
  try {
    const res = await fetch(`${API_BASE}/me`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) {
      throw new Error('Session expired');
    }

    const user = await res.json();
    localStorage.setItem('user', JSON.stringify(user));
    
    // Render sidebar components
    const nameEl = document.getElementById('sidebar-name');
    const locEl = document.getElementById('sidebar-loc-text');
    const avatarEl = document.getElementById('sidebar-avatar');

    if (nameEl) nameEl.innerText = user.name;
    if (locEl) locEl.innerText = user.location || 'Not Specified';
    if (avatarEl) {
      avatarEl.src = `assets/${user.avatar || 'avatar1'}.svg`;
      // Error recovery for avatars
      avatarEl.onerror = () => {
        avatarEl.src = 'https://api.dicebear.com/7.x/bottts/svg?seed=' + user.username;
      };
    }
    
    // Dispatch custom event to notify other scripts that user is loaded
    document.dispatchEvent(new CustomEvent('currentUserLoaded', { detail: user }));
  } catch (err) {
    console.error('Session verification error:', err.message);
    redirectToLogin();
  }
}
