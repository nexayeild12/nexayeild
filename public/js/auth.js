/**
 * NexaYield - Authentication Module
 * Handles login, registration, password strength, and role redirection
 */

document.addEventListener('DOMContentLoaded', () => {
  // Pre-fill referral code from URL parameter: ?ref=CODE
  const urlParams = new URLSearchParams(window.location.search);
  const refCode = urlParams.get('ref');
  const refInput = document.getElementById('referral_code');
  if (refInput && refCode) {
    refInput.value = refCode.trim().toUpperCase();
  }

  // Password visibility toggle
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;

      if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = '<i data-lucide="eye-off"></i>';
      } else {
        input.type = 'password';
        btn.innerHTML = '<i data-lucide="eye"></i>';
      }
      if (window.lucide) lucide.createIcons({ root: btn });
    });
  });

  // Password strength checker for registration
  const pwdInput = document.getElementById('reg-password');
  const strengthBar = document.getElementById('pwd-strength-bar');
  const strengthText = document.getElementById('pwd-strength-text');

  if (pwdInput && strengthBar && strengthText) {
    pwdInput.addEventListener('input', () => {
      const val = pwdInput.value;
      let score = 0;
      if (val.length >= 8) score++;
      if (/[A-Z]/.test(val)) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;

      if (val.length === 0) {
        strengthBar.style.width = '0%';
        strengthBar.style.backgroundColor = 'transparent';
        strengthText.textContent = '';
      } else if (score <= 1) {
        strengthBar.style.width = '25%';
        strengthBar.style.backgroundColor = 'var(--danger)';
        strengthText.textContent = 'Weak';
        strengthText.style.color = 'var(--danger)';
      } else if (score === 2) {
        strengthBar.style.width = '50%';
        strengthBar.style.backgroundColor = 'var(--warning)';
        strengthText.textContent = 'Fair';
        strengthText.style.color = 'var(--warning)';
      } else if (score === 3) {
        strengthBar.style.width = '75%';
        strengthBar.style.backgroundColor = 'var(--accent2)';
        strengthText.textContent = 'Good';
        strengthText.style.color = 'var(--accent2)';
      } else {
        strengthBar.style.width = '100%';
        strengthBar.style.backgroundColor = 'var(--success)';
        strengthText.textContent = 'Strong';
        strengthText.style.color = 'var(--success)';
      }
    });
  }

  // Handle Registration Form Submit
  const regForm = document.getElementById('register-form');
  if (regForm) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = regForm.querySelector('button[type="submit"]');
      const errorAlert = document.getElementById('auth-error');

      if (errorAlert) errorAlert.classList.add('hidden');

      const full_name = document.getElementById('full_name').value.trim();
      const email = document.getElementById('email').value.trim();
      const phone = document.getElementById('phone')?.value.trim() || '';
      const password = document.getElementById('reg-password').value;
      const confirm_password = document.getElementById('confirm_password').value;
      const referral_code = document.getElementById('referral_code')?.value.trim() || '';

      if (password !== confirm_password) {
        if (errorAlert) {
          errorAlert.textContent = 'Passwords do not match.';
          errorAlert.classList.remove('hidden');
        } else {
          showToast('Passwords do not match.', 'error');
        }
        return;
      }

      if (password.length < 8) {
        showToast('Password must be at least 8 characters long.', 'error');
        return;
      }

      const originalBtnText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Creating account...';

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full_name, email, phone, password, referral_code })
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || 'Registration failed');
        }

        // Store tokens
        localStorage.setItem('nexayield_token', data.data.accessToken);
        localStorage.setItem('nexayield_user', JSON.stringify(data.data.user));

        showToast('Registration successful! Redirecting...', 'success');
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 1000);
      } catch (err) {
        if (errorAlert) {
          errorAlert.textContent = err.message;
          errorAlert.classList.remove('hidden');
        } else {
          showToast(err.message, 'error');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      }
    });
  }

  // Handle Login Form Submit
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const errorAlert = document.getElementById('auth-error');

      if (errorAlert) errorAlert.classList.add('hidden');

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const remember_me = document.getElementById('remember_me')?.checked || false;

      const originalBtnText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Signing in...';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, remember_me })
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || 'Invalid email or password');
        }

        if (data.data?.user?.role === 'admin') {
          throw new Error('Administrators must sign in through the Admin Portal.');
        }

        localStorage.setItem('nexayield_token', data.data.accessToken);
        localStorage.setItem('nexayield_user', JSON.stringify(data.data.user));

        showToast('Login successful! Redirecting...', 'success');

        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 800);
      } catch (err) {
        if (errorAlert) {
          errorAlert.textContent = err.message;
          errorAlert.classList.remove('hidden');
        } else {
          showToast(err.message, 'error');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      }
    });
  }
});

