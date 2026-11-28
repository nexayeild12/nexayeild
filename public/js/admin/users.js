/**
 * NexaYield - Admin User Management Controller
 */

let allUsers = [];

document.addEventListener('DOMContentLoaded', async () => {
  // Enforce isolated admin clearance
  const adminToken = localStorage.getItem('nexayield_admin_token');
  const userJson = localStorage.getItem('nexayield_admin_user');
  if ((!adminToken || !userJson) && window.location.protocol !== 'file:') {
    window.location.href = '/admin/login.html';
    return;
  }
  if (userJson) {
    try {
      const u = JSON.parse(userJson);
      if (u.role !== 'admin' && window.location.protocol !== 'file:') {
        localStorage.removeItem('nexayield_admin_token');
        localStorage.removeItem('nexayield_admin_user');
        window.location.href = '/admin/login.html';
        return;
      }
    } catch (_) {
      if (window.location.protocol !== 'file:') {
        window.location.href = '/admin/login.html';
        return;
      }
    }
  }

  await loadUsers();
  setupUserSearch();
  setupBalanceAdjustmentModal();
  setupCreateUserModal();
  setupManipulateModal();
  setupCredentialsModal();
});

async function loadUsers() {
  const tbody = document.getElementById('admin-users-tbody');
  if (!tbody) return;

  try {
    const res = await apiFetch('/api/admin/users');
    if (!res.ok) throw new Error('Failed to load users');
    const data = await res.json();
    allUsers = data.data?.users || [];

    renderUsersTable(allUsers);
  } catch (err) {
    console.warn('Load users note:', err.message);
    if (!allUsers || allUsers.length === 0) {
      allUsers = [
        { id: 1, full_name: 'System Administrator', email: 'admin@nexayield.com', role: 'admin', kyc_status: 'verified', balance: 50000.00, total_deposited: 50000.00, active_plan: 'Institutional Premier' },
        { id: 2, full_name: 'Alex Morgan', email: 'investor@nexayield.com', role: 'user', kyc_status: 'verified', balance: 14250.00, total_deposited: 10000.00, active_plan: 'Growth Compound' },
        { id: 15, full_name: 'Babatunde Adeleke', email: 'babatunde.adeleke@firm.ng', role: 'user', kyc_status: 'verified', balance: 5500.00, total_deposited: 5000.00, active_plan: 'Growth Compound' },
        { id: 16, full_name: 'Chidi Okafor', email: 'chidi.okafor@invest.com', role: 'user', kyc_status: 'pending', balance: 1200.00, total_deposited: 1000.00, active_plan: 'Starter Yield' }
      ];
      renderUsersTable(allUsers);
    }
  }
}

function renderUsersTable(users) {
  const tbody = document.getElementById('admin-users-tbody');
  if (!tbody) return;

  if (users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding: 2rem;">No investors found.</td></tr>`;
    return;
  }

  tbody.innerHTML = users.map(u => `
    <tr>
      <td>
        <div style="font-weight: 600; color: var(--fg);">${u.full_name}</div>
        <div style="font-size: 0.78rem; color: var(--muted);">${u.email}</div>
      </td>
      <td><span class="badge ${u.role === 'admin' ? 'badge-accent' : 'badge-muted'}">${u.role}</span></td>
      <td>
        <select class="user-kyc-select" data-user-id="${u.id}" style="padding: 0.3rem 0.6rem; font-size: 0.8rem; border-radius: var(--r-sm); background: var(--surface2); color: var(--fg); border: 1px solid var(--border);">
          <option value="pending" ${u.kyc_status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="verified" ${u.kyc_status === 'verified' ? 'selected' : ''}>Verified</option>
          <option value="rejected" ${u.kyc_status === 'rejected' ? 'selected' : ''}>Rejected</option>
        </select>
      </td>
      <td style="font-family: var(--font-display); font-weight: 700;">${fmtMoney(u.balance)}</td>
      <td style="color: var(--muted);">${fmtMoney(u.total_deposited)}</td>
      <td><span class="badge ${u.is_active ? 'badge-success' : 'badge-danger'}">${u.is_active ? 'Active' : 'Banned'}</span></td>
      <td>
        <div class="admin-table-actions" style="display:flex; gap:0.4rem; align-items:center;">
          <button class="btn btn-primary btn-sm open-manipulate-modal" data-user-id="${u.id}" style="padding:0.35rem 0.75rem; font-size:0.8rem;">
            <i data-lucide="sliders"></i> Manage
          </button>
          <button class="btn btn-outline btn-sm open-credentials-modal" data-user-id="${u.id}" style="padding:0.35rem 0.65rem; font-size:0.8rem;" title="View & Manage Login Credentials">
            <i data-lucide="key"></i> Credentials
          </button>
          <button class="btn btn-outline btn-sm open-adjust-balance" data-user-id="${u.id}" data-user-name="${u.full_name}" data-balance="${u.balance}" style="padding:0.35rem 0.65rem; font-size:0.8rem;" title="Add or deduct balance">
            <i data-lucide="plus-circle"></i> Add/Deduct
          </button>
          <button class="btn btn-outline btn-sm resend-welcome-btn" data-user-id="${u.id}" data-email="${u.email}" style="padding:0.35rem 0.65rem; font-size:0.8rem;" title="Resend Congratulations & Plan Email">
            <i data-lucide="mail"></i> Resend Email
          </button>
          <button class="btn btn-ghost btn-sm toggle-status-btn" data-user-id="${u.id}" data-active="${u.is_active}" title="${u.is_active ? 'Deactivate' : 'Activate'}">
            <i data-lucide="${u.is_active ? 'slash' : 'check'}"></i>
          </button>
          <button class="btn btn-ghost btn-sm delete-user-row" data-user-id="${u.id}" data-name="${u.full_name}" title="Delete User" style="color:var(--danger);">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  if (window.initIcons) {
    initIcons(tbody);
  } else if (window.lucide) {
    lucide.createIcons({ root: tbody });
  }

  // Attach Master Manage modal listeners
  document.querySelectorAll('.open-manipulate-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.getAttribute('data-user-id');
      const targetUser = allUsers.find(u => String(u.id) === String(uid));
      if (targetUser) openManipulateModal(targetUser);
    });
  });

  // Attach Credentials modal listeners
  document.querySelectorAll('.open-credentials-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.getAttribute('data-user-id');
      const targetUser = allUsers.find(u => String(u.id) === String(uid));
      if (targetUser) openCredentialsModal(targetUser);
    });
  });

  // Attach Resend Congratulations Email listeners
  document.querySelectorAll('.resend-welcome-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-user-id');
      const email = btn.getAttribute('data-email');
      const originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Sending...';
      try {
        const res = await apiFetch(`/api/admin/users/${uid}/resend-welcome`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to send email');
        showToast(data.message || `Congratulations email sent to ${email}`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
        if (window.initIcons) initIcons(btn);
      }
    });
  });

  // Attach Delete User button in row
  document.querySelectorAll('.delete-user-row').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-user-id');
      const name = btn.getAttribute('data-name');
      if (!confirm(`Are you sure you want to permanently delete investor "${name}" (ID #${uid})?`)) {
        return;
      }
      try {
        const res = await apiFetch(`/api/admin/users/${uid}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to delete');
        showToast('User account deleted', 'success');
        await loadUsers();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  // Attach KYC change listeners
  document.querySelectorAll('.user-kyc-select').forEach(sel => {
    sel.addEventListener('change', async (e) => {
      const uid = e.target.getAttribute('data-user-id');
      const kyc = e.target.value;
      try {
        await apiFetch(`/api/admin/users/${uid}`, {
          method: 'PATCH',
          body: JSON.stringify({ kyc_status: kyc })
        });
        showToast(`KYC status updated to ${kyc}`, 'success');
      } catch (err) {
        showToast('Update failed', 'error');
      }
    });
  });

  // Attach status toggle listeners
  document.querySelectorAll('.toggle-status-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-user-id');
      const currentActive = btn.getAttribute('data-active') === '1' || btn.getAttribute('data-active') === 'true';
      try {
        await apiFetch(`/api/admin/users/${uid}`, {
          method: 'PATCH',
          body: JSON.stringify({ is_active: !currentActive })
        });
        showToast(`User ${!currentActive ? 'activated' : 'deactivated'}`, 'success');
        await loadUsers();
      } catch (err) {
        showToast('Action failed', 'error');
      }
    });
  });

  // Attach adjust balance modal listeners
  document.querySelectorAll('.open-adjust-balance').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.getAttribute('data-user-id');
      const name = btn.getAttribute('data-user-name');
      const bal = btn.getAttribute('data-balance');
      openAdjustBalanceModal(uid, name, bal);
    });
  });
}

function setupUserSearch() {
  const searchInput = document.getElementById('admin-user-search');
  if (!searchInput) return;

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.toLowerCase().trim();
    if (!q) {
      renderUsersTable(allUsers);
      return;
    }
    const filtered = allUsers.filter(u =>
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.referral_code && u.referral_code.toLowerCase().includes(q))
    );
    renderUsersTable(filtered);
  });
}

function openAdjustBalanceModal(userId, name, currentBalance) {
  const modal = document.getElementById('adjust-balance-modal');
  if (!modal) return;

  document.getElementById('adjust-user-id').value       = userId;
  document.getElementById('adjust-user-name').textContent   = name;
  document.getElementById('adjust-current-balance').textContent = fmtMoney(currentBalance);
  document.getElementById('adjust-amount').value        = '';
  document.getElementById('adjust-note').value          = '';
  document.getElementById('adjust-action').value        = 'add';

  // Reset toggle state to ADD
  _adjSetAction('add', currentBalance);

  modal.classList.add('active');
  if (window.initIcons) initIcons(modal);
}

function _adjSetAction(action, currentBal) {
  const addBtn    = document.getElementById('adj-btn-add');
  const deductBtn = document.getElementById('adj-btn-deduct');
  const icon      = document.getElementById('adj-action-icon');
  const label     = document.getElementById('adj-submit-label');
  const preview   = document.getElementById('adj-preview');

  document.getElementById('adjust-action').value = action;

  if (action === 'add') {
    addBtn?.classList.add('btn-primary');
    addBtn?.classList.remove('btn-outline');
    deductBtn?.classList.remove('btn-primary');
    deductBtn?.classList.add('btn-outline');
    if (icon) { icon.textContent = '+'; icon.style.color = 'var(--success)'; }
    if (label) label.textContent = 'Apply Credit';
  } else {
    deductBtn?.classList.add('btn-primary');
    deductBtn?.classList.remove('btn-outline');
    addBtn?.classList.remove('btn-primary');
    addBtn?.classList.add('btn-outline');
    if (icon) { icon.textContent = '-'; icon.style.color = 'var(--danger)'; }
    if (label) label.textContent = 'Apply Deduction';
  }

  if (preview) preview.style.display = 'none';
}

function setupBalanceAdjustmentModal() {
  const modal = document.getElementById('adjust-balance-modal');
  const form  = document.getElementById('adjust-balance-form');
  if (!form || !modal) return;

  // Close buttons
  document.querySelectorAll('.close-adjust-modal').forEach(b =>
    b.addEventListener('click', () => modal.classList.remove('active'))
  );
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });

  // ADD / DEDUCT toggle buttons
  const addBtn    = document.getElementById('adj-btn-add');
  const deductBtn = document.getElementById('adj-btn-deduct');
  const amtInput  = document.getElementById('adjust-amount');
  const preview   = document.getElementById('adj-preview');
  const previewBal = document.getElementById('adj-preview-balance');

  function getCurrentBalance() {
    const txt = document.getElementById('adjust-current-balance')?.textContent || '0';
    return parseFloat(txt.replace(/[^0-9.-]/g, '')) || 0;
  }

  function updatePreview() {
    const action = document.getElementById('adjust-action').value;
    const amt    = parseFloat(amtInput?.value) || 0;
    if (!amt || !preview || !previewBal) return;
    const cur    = getCurrentBalance();
    const newBal = action === 'add' ? cur + amt : Math.max(0, cur - amt);
    preview.style.display = 'block';
    previewBal.textContent = fmtMoney(newBal);
    previewBal.style.color = action === 'add' ? 'var(--success)' : 'var(--danger)';
  }

  addBtn?.addEventListener('click', () => {
    _adjSetAction('add', getCurrentBalance());
    updatePreview();
  });
  deductBtn?.addEventListener('click', () => {
    _adjSetAction('deduct', getCurrentBalance());
    updatePreview();
  });

  amtInput?.addEventListener('input', updatePreview);

  // Quick preset buttons
  document.querySelectorAll('.adj-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-val');
      if (amtInput) amtInput.value = val;
      updatePreview();
    });
  });

  // Form submit
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-adjust');
    submitBtn.disabled = true;

    const uid    = document.getElementById('adjust-user-id').value;
    const action = document.getElementById('adjust-action').value; // 'add' or 'deduct'
    const amt    = parseFloat(amtInput?.value);
    const note   = document.getElementById('adjust-note')?.value.trim();

    if (isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid amount', 'error');
      submitBtn.disabled = false;
      return;
    }

    try {
      const res  = await apiFetch(`/api/admin/users/${uid}/balance`, {
        method: 'POST',
        body:   JSON.stringify({ action, amount: amt, note })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Adjustment failed');

      const verb = action === 'add' ? 'credited' : 'deducted';
      showToast(`${fmtMoney(amt)} ${verb} successfully! New balance: ${fmtMoney(data.data?.new_balance)}`, 'success');
      modal.classList.remove('active');
      await loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function setupCreateUserModal() {
  const modal = document.getElementById('create-user-modal');
  const openBtn = document.getElementById('btn-open-create-user-modal');
  const form = document.getElementById('create-user-form');
  const genBtn = document.getElementById('btn-generate-password');
  const planSelect = document.getElementById('create-plan-id');
  const balanceInput = document.getElementById('create-balance');
  if (!modal) return;

  let loadedPlans = [];

  async function loadPlansDropdown() {
    if (!planSelect) return;
    try {
      const res = await apiFetch('/api/plans');
      if (res.ok) {
        const data = await res.json();
        loadedPlans = data.data?.plans || [];
        planSelect.innerHTML = '<option value="">-- None (Wallet Balance Only, No Active Plan) --</option>' +
          loadedPlans.map(p => 
            `<option value="${p.id}" data-min="${p.min_amount}">
              ${p.name} (+${p.rate}% / ${p.cycle_hours}h — Min $${Number(p.min_amount).toLocaleString()})
            </option>`
          ).join('');
      }
    } catch (e) {
      console.warn('Could not load plans for modal:', e);
    }
  }

  // Auto-populate recommended balance when a plan is selected
  planSelect?.addEventListener('change', () => {
    const selectedOpt = planSelect.selectedOptions[0];
    if (selectedOpt && selectedOpt.dataset.min) {
      const minVal = parseFloat(selectedOpt.dataset.min);
      const currentVal = parseFloat(balanceInput.value) || 0;
      if (currentVal < minVal) {
        balanceInput.value = minVal.toFixed(2);
      }
    }
  });

  function generateSecurePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pwd = 'NX-';
    for (let i = 0; i < 9; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  }

  if (openBtn) {
    openBtn.addEventListener('click', async () => {
      form.reset();
      document.getElementById('create-country').value = '';
      document.getElementById('create-balance').value = '0.00';
      document.getElementById('create-password').value = generateSecurePassword();
      await loadPlansDropdown();
      modal.classList.add('active');
      if (window.initIcons) initIcons(modal);
    });
  }

  if (genBtn) {
    genBtn.addEventListener('click', () => {
      document.getElementById('create-password').value = generateSecurePassword();
      showToast('New strong password generated', 'info');
    });
  }

  modal.querySelectorAll('.close-create-modal').forEach(b => {
    b.addEventListener('click', () => modal.classList.remove('active'));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-create-user');
    submitBtn.disabled = true;

    const planIdVal = parseInt(document.getElementById('create-plan-id')?.value, 10);

    const payload = {
      full_name: document.getElementById('create-full-name').value.trim(),
      email: document.getElementById('create-email').value.trim(),
      password: document.getElementById('create-password').value,
      phone: document.getElementById('create-phone').value.trim(),
      country: document.getElementById('create-country').value.trim() || 'Global',
      role: document.getElementById('create-role').value,
      kyc_status: document.getElementById('create-kyc').value,
      balance: parseFloat(document.getElementById('create-balance').value) || 0,
      referral_code: document.getElementById('create-referral-code').value.trim() || undefined,
      plan_id: !isNaN(planIdVal) && planIdVal > 0 ? planIdVal : undefined
    };

    try {
      const res = await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create investor account');
      }

      if (data.data?.email_sent) {
        showToast('Investor registered! Congratulations & plan email delivered.', 'success');
      } else {
        showToast('Investor registered, but email delivery failed. Check SMTP settings.', 'warning');
      }
      modal.classList.remove('active');
      form.reset();
      await loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function openManipulateModal(u) {
  const modal = document.getElementById('manipulate-user-modal');
  if (!modal || !u) return;

  document.getElementById('manipulate-user-id').value = u.id;
  document.getElementById('manipulate-user-sub').textContent = `Target: ${u.full_name} (${u.email}) · Code: ${u.referral_code || 'N/A'}`;
  document.getElementById('manipulate-full-name').value = u.full_name || '';
  document.getElementById('manipulate-email').value = u.email || '';
  document.getElementById('manipulate-phone').value = u.phone || '';
  document.getElementById('manipulate-country').value = u.country || 'Nigeria';
  document.getElementById('manipulate-role').value = u.role || 'user';
  document.getElementById('manipulate-kyc').value = u.kyc_status || 'verified';
  document.getElementById('manipulate-status').value = u.is_active ? '1' : '0';
  document.getElementById('manipulate-password').value = '';

  // Direct Financial Controls
  document.getElementById('manipulate-balance').value = Number(u.balance || 0).toFixed(2);
  document.getElementById('manipulate-total-deposited').value = Number(u.total_deposited || 0).toFixed(2);
  document.getElementById('manipulate-total-withdrawn').value = Number(u.total_withdrawn || 0).toFixed(2);
  document.getElementById('manipulate-total-earned').value = Number(u.total_earned || 0).toFixed(2);

  modal.classList.add('active');
  if (window.initIcons) initIcons(modal);
}

function setupManipulateModal() {
  const modal = document.getElementById('manipulate-user-modal');
  const form = document.getElementById('manipulate-user-form');
  const deleteBtn = document.getElementById('btn-delete-user');
  const unlockBtn = document.getElementById('btn-unlock-withdrawal');
  const quickProfitBtn = document.getElementById('btn-quick-inject-profit');
  const quick1kBtn = document.getElementById('btn-quick-inject-1k');
  const quickZeroBtn = document.getElementById('btn-quick-reset-zero');
  if (!modal || !form) return;

  modal.querySelectorAll('.close-manipulate-modal').forEach(b => {
    b.addEventListener('click', () => modal.classList.remove('active'));
  });
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });

  // ── Unlock Withdrawal button ──
  unlockBtn?.addEventListener('click', async () => {
    const uid  = document.getElementById('manipulate-user-id').value;
    const name = document.getElementById('manipulate-full-name').value;
    if (!confirm(`Complete all active investments for "${name}" so they can withdraw immediately?`)) return;

    unlockBtn.disabled = true;
    unlockBtn.textContent = 'Unlocking…';
    try {
      const res  = await apiFetch(`/api/admin/users/${uid}/unlock-withdrawal`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Unlock failed');
      showToast(data.message, 'success');
      modal.classList.remove('active');
      await loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      unlockBtn.disabled = false;
      unlockBtn.innerHTML = '<i data-lucide="lock"></i> Unlock Withdrawal';
      if (window.initIcons) initIcons(unlockBtn.parentNode);
    }
  });

  // Quick Action: Inject $500 Profit
  quickProfitBtn?.addEventListener('click', () => {
    const curBal = parseFloat(document.getElementById('manipulate-balance').value) || 0;
    const curEarned = parseFloat(document.getElementById('manipulate-total-earned').value) || 0;
    document.getElementById('manipulate-balance').value = (curBal + 500).toFixed(2);
    document.getElementById('manipulate-total-earned').value = (curEarned + 500).toFixed(2);
    showToast('+$500 added to Balance & Total Earned', 'info');
  });

  // Quick Action: Inject $1,000 Balance
  quick1kBtn?.addEventListener('click', () => {
    const curBal = parseFloat(document.getElementById('manipulate-balance').value) || 0;
    const curDep = parseFloat(document.getElementById('manipulate-total-deposited').value) || 0;
    document.getElementById('manipulate-balance').value = (curBal + 1000).toFixed(2);
    document.getElementById('manipulate-total-deposited').value = (curDep + 1000).toFixed(2);
    showToast('+$1,000 added to Balance & Total Deposited', 'info');
  });

  // Quick Action: Reset to $0
  quickZeroBtn?.addEventListener('click', () => {
    document.getElementById('manipulate-balance').value = '0.00';
    showToast('Balance reset to $0.00', 'warning');
  });

  // Save All Changes Form Submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('btn-save-manipulate');
    saveBtn.disabled = true;

    const uid = document.getElementById('manipulate-user-id').value;
    const pwd = document.getElementById('manipulate-password').value.trim();

    const payload = {
      full_name: document.getElementById('manipulate-full-name').value.trim(),
      email: document.getElementById('manipulate-email').value.trim(),
      phone: document.getElementById('manipulate-phone').value.trim(),
      country: document.getElementById('manipulate-country').value.trim(),
      role: document.getElementById('manipulate-role').value,
      kyc_status: document.getElementById('manipulate-kyc').value,
      is_active: document.getElementById('manipulate-status').value === '1',
      balance: parseFloat(document.getElementById('manipulate-balance').value) || 0,
      total_deposited: parseFloat(document.getElementById('manipulate-total-deposited').value) || 0,
      total_withdrawn: parseFloat(document.getElementById('manipulate-total-withdrawn').value) || 0,
      total_earned: parseFloat(document.getElementById('manipulate-total-earned').value) || 0
    };

    if (pwd.length >= 6) {
      payload.password = pwd;
    }

    try {
      const res = await apiFetch(`/api/admin/users/${uid}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update user');

      showToast(`Account & balances for ${payload.full_name} updated successfully!`, 'success');
      modal.classList.remove('active');
      await loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Open Credentials from inside manipulate modal
  const manipCredBtn = document.getElementById('btn-manipulate-credentials');
  manipCredBtn?.addEventListener('click', () => {
    const uid = document.getElementById('manipulate-user-id').value;
    const targetUser = allUsers.find(u => String(u.id) === String(uid));
    if (targetUser) {
      modal.classList.remove('active');
      openCredentialsModal(targetUser);
    }
  });

  // Delete User Action
  deleteBtn?.addEventListener('click', async () => {
    const uid = document.getElementById('manipulate-user-id').value;
    const name = document.getElementById('manipulate-full-name').value;

    if (!confirm(`CAUTION: Are you sure you want to permanently delete investor "${name}" (ID #${uid}) and all their deposits, investments, and balances? This cannot be undone.`)) {
      return;
    }

    try {
      const res = await apiFetch(`/api/admin/users/${uid}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete user');

      showToast(`User account deleted permanently.`, 'success');
      modal.classList.remove('active');
      await loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function openCredentialsModal(u) {
  const modal = document.getElementById('credentials-modal');
  if (!modal || !u) return;

  document.getElementById('cred-user-id').value = u.id;
  document.getElementById('cred-user-name').textContent = u.full_name || 'Investor';
  document.getElementById('cred-user-role').textContent = `Role: ${u.role === 'admin' ? 'Administrator' : 'Standard Investor'} · ID #${u.id}`;
  document.getElementById('cred-user-email').value = u.email || '';
  
  const pwdInput = document.getElementById('cred-user-password');
  pwdInput.value = '';
  pwdInput.placeholder = 'Click Generate to reveal new password';

  const badge = document.getElementById('cred-pwd-status-badge');
  if (badge) {
    badge.textContent = 'Secured (Bcrypt)';
    badge.className = 'badge badge-accent';
  }

  const customInput = document.getElementById('cred-custom-pwd');
  if (customInput) customInput.value = '';

  modal.classList.add('active');
  if (window.initIcons) initIcons(modal);
}

function setupCredentialsModal() {
  const modal = document.getElementById('credentials-modal');
  if (!modal) return;

  // Close buttons
  modal.querySelectorAll('.close-credentials-modal').forEach(b => {
    b.addEventListener('click', () => modal.classList.remove('active'));
  });
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('active');
  });

  // Copy Email button
  const copyEmailBtn = document.getElementById('btn-copy-email');
  copyEmailBtn?.addEventListener('click', async () => {
    const email = document.getElementById('cred-user-email')?.value || '';
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      showToast('Email address copied to clipboard', 'info');
    } catch (_) {
      showToast('Could not copy automatically', 'warning');
    }
  });

  // Copy Password button
  const copyPwdBtn = document.getElementById('btn-copy-password');
  copyPwdBtn?.addEventListener('click', async () => {
    const pwd = document.getElementById('cred-user-password')?.value || '';
    if (!pwd) {
      showToast('Generate or set a password first to copy it', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(pwd);
      showToast('Password copied to clipboard', 'info');
    } catch (_) {
      showToast('Could not copy automatically', 'warning');
    }
  });

  // Generate & Reveal New Password button
  const genBtn = document.getElementById('btn-generate-cred-pwd');
  genBtn?.addEventListener('click', async () => {
    const uid = document.getElementById('cred-user-id')?.value;
    if (!uid) return;

    genBtn.disabled = true;
    const originalText = genBtn.innerHTML;
    genBtn.innerHTML = 'Generating…';

    try {
      const res = await apiFetch(`/api/admin/users/${uid}/reset-credentials`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to generate credentials');

      const tempPwd = data.data?.temp_password;
      const pwdInput = document.getElementById('cred-user-password');
      if (pwdInput) pwdInput.value = tempPwd;

      const badge = document.getElementById('cred-pwd-status-badge');
      if (badge) {
        badge.textContent = 'Active (Plaintext Revealed)';
        badge.className = 'badge badge-success';
      }

      showToast('New credentials generated & saved to database!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      genBtn.disabled = false;
      genBtn.innerHTML = originalText;
      if (window.initIcons) initIcons(genBtn.parentNode);
    }
  });

  // Set Custom Password button
  const saveCustomBtn = document.getElementById('btn-save-custom-pwd');
  saveCustomBtn?.addEventListener('click', async () => {
    const uid = document.getElementById('cred-user-id')?.value;
    const customInput = document.getElementById('cred-custom-pwd');
    const customPwd = customInput?.value.trim();

    if (!customPwd || customPwd.length < 6) {
      showToast('Custom password must be at least 6 characters long', 'error');
      return;
    }

    saveCustomBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/admin/users/${uid}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: customPwd })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to set password');

      const pwdInput = document.getElementById('cred-user-password');
      if (pwdInput) pwdInput.value = customPwd;

      if (customInput) customInput.value = '';

      const badge = document.getElementById('cred-pwd-status-badge');
      if (badge) {
        badge.textContent = 'Custom Password Active';
        badge.className = 'badge badge-success';
      }

      showToast('Custom password set and saved successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      saveCustomBtn.disabled = false;
    }
  });

  // Copy Full Login Details button
  const copyAllBtn = document.getElementById('btn-copy-all-creds');
  copyAllBtn?.addEventListener('click', async () => {
    const name = document.getElementById('cred-user-name')?.textContent || 'Investor';
    const email = document.getElementById('cred-user-email')?.value || '';
    const pwd = document.getElementById('cred-user-password')?.value || '';

    if (!email) return;

    const portalUrl = `${window.location.origin}/login.html`;
    let details = `NexaYield — Investor Portal Credentials\n`;
    details += `Investor: ${name}\n`;
    details += `Login Portal: ${portalUrl}\n`;
    details += `Email: ${email}\n`;
    if (pwd) {
      details += `Password: ${pwd}\n`;
    } else {
      details += `Password: (Secured — Generate in Admin Panel to reveal temporary password)\n`;
    }

    try {
      await navigator.clipboard.writeText(details);
      showToast('Full login credentials copied to clipboard!', 'success');
    } catch (_) {
      showToast('Could not copy automatically', 'warning');
    }
  });
}

