// Authentication functionality

document.addEventListener('DOMContentLoaded', function() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Signup form
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }
});

async function handleLogin(e) {
    e.preventDefault();
    hideError();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const loginBtn = document.getElementById('login-btn');

    if (!email || !password) {
        showError('Please fill in all fields');
        return;
    }

    showLoading(loginBtn, 'Signing In...');

    try {
        const response = await apiCall('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });

        if (response.success) {
            localStorage.setItem('user', JSON.stringify(response.user));
            window.location.href = 'dashboard.html';
        } else {
            showError(response.message || 'Login failed');
        }
    } catch (error) {
        showError('Network error. Please try again.');
    } finally {
        hideLoading(loginBtn, 'Sign In');
    }
}

async function handleSignup(e) {
    e.preventDefault();
    hideError();

    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const signupBtn = document.getElementById('signup-btn');

    if (!name || !email || !password) {
        showError('Please fill in all fields');
        return;
    }

    showLoading(signupBtn, 'Creating Account...');

    try {
        const response = await apiCall('/api/auth/signup', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
        });

        if (response.success) {
            alert('Account created successfully!');
            window.location.href = 'login.html';
        } else {
            showError(response.message || 'Signup failed');
        }
    } catch (error) {
        showError('Network error. Please try again.');
    } finally {
        hideLoading(signupBtn, 'Create Account');
    }
}