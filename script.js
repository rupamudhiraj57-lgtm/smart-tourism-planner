// Common functionality for all pages

// Theme management
function initTheme() {
    const theme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        const icon = themeToggle.querySelector('i');
        if (icon) {
            icon.setAttribute('data-lucide', theme === 'light' ? 'moon' : 'sun');
            // Re-initialize Lucide icons
            if (window.lucide) {
                window.lucide.createIcons();
            }
        }
    }
}

// Initialize theme on page load
document.addEventListener('DOMContentLoaded', function() {
    initTheme();
    updateNavbarUser();
});

// Update navbar with user information
function updateNavbarUser() {
    const user = getCurrentUser();
    const navLinks = document.querySelector('.nav-links');
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const themeIcon = currentTheme === 'light' ? 'moon' : 'sun';

    if (!navLinks) return;

    if (user) {
        navLinks.innerHTML = `
            <a href="dashboard.html" class="nav-link" style="display: flex; align-items: center; gap: 0.4rem;">
                <i data-lucide="user"></i> ${user.name.split(' ')[0]}
            </a>
            <button id="logout-btn" class="nav-link" style="background: none; border: none; cursor: pointer; font-family: inherit; font-size: inherit; color: var(--error); display: flex; align-items: center; gap: 0.4rem;">
                <i data-lucide="log-out"></i> Logout
            </button>
            <button id="theme-toggle" class="btn-icon" aria-label="Toggle theme">
                <i data-lucide="${themeIcon}"></i>
            </button>
        `;
    } else {
        navLinks.innerHTML = `
            <a href="login.html" class="nav-link" style="display: flex; align-items: center; gap: 0.4rem;">
                <i data-lucide="log-in"></i> Login
            </a>
            <a href="signup.html" class="btn btn-primary btn-glow" style="padding: 0.5rem 1.2rem; display: inline-flex; align-items: center; gap: 0.4rem;">
                <i data-lucide="user-plus"></i> Join Free
            </a>
            <button id="theme-toggle" class="btn-icon" aria-label="Toggle theme">
                <i data-lucide="${themeIcon}"></i>
            </button>
        `;
    }

    if (window.lucide) {
        window.lucide.createIcons();
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            localStorage.removeItem('user');
            updateNavbarUser();
            window.location.href = 'index.html';
        });
    }

    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
}

// API base URL - adjust this to match your backend
const hostname = window.location.hostname;
const protocol = window.location.protocol;
console.log('Detected hostname:', hostname, 'protocol:', protocol);
const API_BASE = (hostname === 'localhost' || hostname === '127.0.0.1' || protocol === 'file:') ? 'http://localhost:5000' : '';
console.log('API_BASE set to:', API_BASE); 

// Generic API call function
async function apiCall(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    console.log('apiCall called with endpoint:', endpoint, 'full URL:', url);
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        },
        ...options
    };

    try {
        const response = await fetch(url, config);
        console.log('apiCall response status:', response.status);
        const data = await response.json();
        console.log('apiCall response data:', data);
        return data;
    } catch (error) {
        console.error('API call failed:', error);
        throw error;
    }
}

// Show/hide loading spinner
function showLoading(button, text = 'Loading...') {
    const btnText = button.querySelector('span');
    const spinner = button.querySelector('.spinner') || button.querySelector('#login-spinner') || button.querySelector('#signup-spinner');

    if (btnText) btnText.textContent = text;
    if (spinner) spinner.style.display = 'block';
    button.disabled = true;
}

function hideLoading(button, text = 'Submit') {
    const btnText = button.querySelector('span');
    const spinner = button.querySelector('.spinner') || button.querySelector('#login-spinner') || button.querySelector('#signup-spinner');

    if (btnText) btnText.textContent = text;
    if (spinner) spinner.style.display = 'none';
    button.disabled = false;
}

// Show error message
function showError(message, containerId = 'error-message') {
    const errorDiv = document.getElementById(containerId);
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
    }
}

// Hide error message
function hideError(containerId = 'error-message') {
    const errorDiv = document.getElementById(containerId);
    if (errorDiv) {
        errorDiv.style.display = 'none';
    }
}

// Utility function to get current user
function getCurrentUser() {
    return JSON.parse(localStorage.getItem('user') || 'null');
}

// Check if user is logged in
function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// Start Planning button handler
function startPlanning() {
    if (requireAuth()) {
        window.location.href = 'plan.html';
    }
}

// Explore Features - scroll to why choose section
function scrollToFeatures() {
    document.querySelector('.section-title').scrollIntoView({ behavior: 'smooth' });
}
