/**
 * NexaYield - Withdrawal Form & Validation
 * Includes investment-lock check: users cannot withdraw while a plan is active.
 */

let userAvailableBalance = 0;
let withdrawalLocked = false;

document.addEventListener('DOMContentLoaded', async () => {
  await checkWithdrawalStatus();
  setupMethodSwitcher();
  setupWithdrawalForm();
});

/* ═══════════════════════════════
   CHECK LOCK STATUS
   ═══════════════════════════════ */
async function checkWithdrawalStatus() {
  try {
    const res = await apiFetch('/api/withdrawals/status');
    if (!res.ok) return;
    const data = await res.json();
    const info = data.data;

    userAvailableBalance = Number(info.balance) || 0;

    // Update balance display
    const balDisplay = document.getElementById('with-avail-balance');
    if (balDisplay) balDisplay.textContent = fmtMoney(userAvailableBalance);

    if (info.locked) {
      withdrawalLocked = true;
      showLockBanner(info);
    } else {
      withdrawalLocked = false;
      hideLockBanner();
    }
  } catch (err) {
    console.error('Failed to load withdrawal status:', err);
    // Fallback: try to get balance only
    try {
      const res2 = await apiFetch('/api/user/me');
      if (res2.ok) {
        const d2 = await res2.json();
        userAvailableBalance = Number(d2.data?.user?.balance) || 0;
        const balDisplay = document.getElementById('with-avail-balance');
        if (balDisplay) balDisplay.textContent = fmtMoney(userAvailableBalance);
      }
    } catch (_) {}
  }
}

function showLockBanner(info) {
  // Remove existing banner if any
  const existing = document.getElementById('withdrawal-lock-banner');
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = 'withdrawal-lock-banner';

  // ── KYC Pending Banner ──
  if (info.reason === 'kyc_pending' || (info.kyc_status && info.kyc_status !== 'verified')) {
    const isRejected = info.kyc_status === 'rejected';
    banner.style.cssText = `
      background: rgba(255,95,126,0.08);
      border: 1px solid rgba(255,95,126,0.35);
      border-radius: var(--r-md);
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.5rem;
      display: flex;
      gap: 1rem;
      align-items: flex-start;
    `;
    banner.innerHTML = `
      <div style="flex-shrink:0; color:var(--danger); margin-top:0.1rem;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
      </div>
      <div style="flex:1;">
        <div style="font-weight:700; color:var(--danger); font-size:0.95rem; margin-bottom:0.4rem;">
          ${isRejected ? 'KYC Verification Rejected' : 'Account Pending KYC Verification'}
        </div>
        <div style="font-size:0.85rem; color:var(--muted); line-height:1.6;">
          ${isRejected
            ? 'Your KYC verification was rejected. Please <strong style="color:var(--fg);">contact support</strong> to resolve your account status before you can withdraw funds.'
            : 'Your account is currently under review by our compliance team. Withdrawals will be enabled once your identity is <strong style="color:var(--fg);">verified by administration</strong>.'}
        </div>
        <div style="margin-top:0.9rem;">
          <a href="mailto:support@nexayield.com" style="font-size:0.82rem; color:var(--accent); text-decoration:none; font-weight:600;">
            Contact Support →
          </a>
        </div>
      </div>
    `;
  } else {
    // ── Investment Lock Banner ──
    const hours = info.hours_remaining || 0;
    const days  = Math.floor(hours / 24);
    const remH  = hours % 24;
    const timeStr = days > 0
      ? `${days}d ${remH}h remaining`
      : `${hours}h remaining`;

    const unlockDate = info.earliest_unlock
      ? new Date(info.earliest_unlock).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
      : 'Next cycle completion';

    banner.style.cssText = `
      background: rgba(255,95,126,0.08);
      border: 1px solid rgba(255,95,126,0.35);
      border-radius: var(--r-md);
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.5rem;
      display: flex;
      gap: 1rem;
      align-items: flex-start;
    `;
    banner.innerHTML = `
      <div style="flex-shrink:0; color:var(--danger); margin-top:0.1rem;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      </div>
      <div style="flex:1;">
        <div style="font-weight:700; color:var(--danger); font-size:0.95rem; margin-bottom:0.4rem;">
          Withdrawal Locked — Active Plan in Progress
        </div>
        <div style="font-size:0.85rem; color:var(--muted); line-height:1.6;">
          Your capital is currently deployed in <strong style="color:var(--fg);">${info.plan_name || 'an active investment'}</strong>.
          Withdrawals are locked until your plan cycle completes to protect your earnings.
        </div>
        <div style="margin-top:0.75rem; display:flex; gap:1.5rem; flex-wrap:wrap;">
          <div>
            <div style="font-size:0.72rem; text-transform:uppercase; color:var(--muted); margin-bottom:0.15rem;">Active Investments</div>
            <div style="font-weight:700; color:var(--fg);">${info.active_investments || 1}</div>
          </div>
          <div>
            <div style="font-size:0.72rem; text-transform:uppercase; color:var(--muted); margin-bottom:0.15rem;">Unlocks At</div>
            <div style="font-weight:700; color:var(--fg);">${unlockDate}</div>
          </div>
          <div>
            <div style="font-size:0.72rem; text-transform:uppercase; color:var(--muted); margin-bottom:0.15rem;">Time Remaining</div>
            <div style="font-weight:700; color:var(--warning);">${timeStr}</div>
          </div>
        </div>
      </div>
    `;
  }

  // Insert before the balance callout
  const balCallout = document.getElementById('with-avail-balance')?.closest('div[style]');
  const form = document.getElementById('withdrawal-form');

  if (balCallout && balCallout.parentNode) {
    balCallout.parentNode.insertBefore(banner, balCallout);
  } else if (form && form.parentNode) {
    form.parentNode.insertBefore(banner, form);
  }

  // Visually disable the form
  if (form) {
    form.style.opacity = '0.4';
    form.style.pointerEvents = 'none';
    form.setAttribute('aria-disabled', 'true');
  }

  // Lock the submit button
  const submitBtn = form?.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.style.cursor = 'not-allowed';
    submitBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" style="display:inline;margin-right:0.4rem;">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>
      Locked Until Plan Completes
    `;
  }

  // Dim the max balance button too
  const maxBtn = document.getElementById('btn-max-amount');
  if (maxBtn) maxBtn.style.display = 'none';
}

function hideLockBanner() {
  const banner = document.getElementById('withdrawal-lock-banner');
  if (banner) banner.remove();

  const form = document.getElementById('withdrawal-form');
  if (form) {
    form.style.opacity = '';
    form.style.pointerEvents = '';
    form.removeAttribute('aria-disabled');
  }
}

/* ═══════════════════════════════
   METHOD SWITCHER
   ═══════════════════════════════ */
function setupMethodSwitcher() {
  const methodSelect = document.getElementById('withdrawal-method');
  const bankFields   = document.getElementById('bank-details-fields');
  const cryptoFields = document.getElementById('crypto-details-fields');

  if (!methodSelect) return;

  methodSelect.addEventListener('change', () => {
    const method = methodSelect.value;
    if (method === 'bank_wire' || method === 'bank_transfer') {
      bankFields?.classList.remove('hidden');
      cryptoFields?.classList.add('hidden');
    } else {
      bankFields?.classList.add('hidden');
      cryptoFields?.classList.remove('hidden');
    }
  });
}

/* ═══════════════════════════════
   WITHDRAWAL FORM
   ═══════════════════════════════ */
function setupWithdrawalForm() {
  const form        = document.getElementById('withdrawal-form');
  const amountInput = document.getElementById('with-amount');
  const maxBtn      = document.getElementById('btn-max-amount');

  if (maxBtn && amountInput) {
    maxBtn.addEventListener('click', () => {
      amountInput.value = userAvailableBalance.toFixed(2);
    });
  }

  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();

    // Double-check lock state at submit time
    if (withdrawalLocked) {
      showToast('Withdrawals are currently locked. Please check the notice above.', 'error');
      return;
    }

    const amount = parseFloat(amountInput.value);
    const method = document.getElementById('withdrawal-method').value;

    if (!amount || amount < 20) {
      showToast('Minimum withdrawal amount is $20.00', 'error');
      return;
    }
    if (amount > userAvailableBalance) {
      showToast(`Requested amount exceeds available balance (${fmtMoney(userAvailableBalance)})`, 'error');
      return;
    }

    let account_detail = {};

    if (method === 'bank_wire' || method === 'bank_transfer') {
      const bank_country   = document.getElementById('bank_country')?.value || 'International';
      const bank_name      = document.getElementById('bank_name')?.value.trim();
      const account_number = document.getElementById('account_number')?.value.trim();
      const swift_code     = document.getElementById('swift_code')?.value.trim();
      const account_name   = document.getElementById('account_name')?.value.trim();

      if (!bank_name || !account_number || !account_name) {
        showToast('Please fill in required bank account details', 'error');
        return;
      }
      account_detail = { bank_country, bank_name, account_number, swift_code, account_name };
    } else {
      const wallet_address = document.getElementById('wallet_address')?.value.trim();
      const network        = document.getElementById('crypto_network')?.value || method.toUpperCase();

      if (!wallet_address) {
        showToast('Please enter your destination wallet address', 'error');
        return;
      }
      account_detail = { wallet_address, network };
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Submitting Request...';

    try {
      const res  = await apiFetch('/api/withdrawals', {
        method: 'POST',
        body:   JSON.stringify({ amount, method, account_detail })
      });
      const data = await res.json();

      if (!res.ok) {
        // Show lock message specifically if the server also blocked it
        if (data.code === 'WITHDRAWAL_LOCKED') {
          withdrawalLocked = true;
          showLockBanner(data.data || {});
          throw new Error(data.message);
        }
        if (data.code === 'KYC_PENDING') {
          withdrawalLocked = true;
          showLockBanner({ reason: 'kyc_pending', kyc_status: 'pending' });
          throw new Error(data.message);
        }
        throw new Error(data.message || 'Withdrawal failed');
      }

      showToast('Withdrawal request submitted for review!', 'success');
      setTimeout(() => { window.location.href = '/transactions.html'; }, 1200);
    } catch (err) {
      showToast(err.message, 'error');
      if (!withdrawalLocked) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i data-lucide="arrow-up-circle"></i> Request Payout';
        if (window.initIcons) initIcons(submitBtn.parentNode);
        else if (window.lucide) lucide.createIcons({ root: submitBtn });
      }
    }
  });
}
