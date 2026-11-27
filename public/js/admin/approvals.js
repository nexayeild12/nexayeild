/**
 * NexaYield - Admin Deposit & Withdrawal Approvals
 * Handles: deposit list, withdrawal list, manual deposit injection,
 * manual withdrawal injection, process modal, delete actions.
 */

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

  // --- DEPOSITS PAGE ---
  if (document.getElementById('admin-deposits-tbody')) {
    await loadAdminDeposits();

    // Wire up the manual deposit modal if the button exists
    if (document.getElementById('btn-open-manual-deposit-modal')) {
      await loadUsersForDropdown('manual-dep-user-select');
      setupManualDepositModal();
    }
  }

  // --- WITHDRAWALS PAGE ---
  if (document.getElementById('admin-withdrawals-tbody')) {
    await loadAdminWithdrawals();
    setupWithdrawalActionModal();

    // Wire up the manual withdrawal modal if the button exists
    if (document.getElementById('btn-open-manual-withdrawal-modal')) {
      await loadUsersForDropdown('manual-with-user-select');
      setupManualWithdrawalModal();
    }
  }
});

/* ═══════════════════════════════════════════════
   SHARED HELPER — populate a <select> with users
   ═══════════════════════════════════════════════ */
async function loadUsersForDropdown(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  try {
    const res = await apiFetch('/api/admin/users');
    const data = await res.json();
    const users = data.data?.users || [];
    if (users.length === 0) {
      sel.innerHTML = '<option value="">No investors found</option>';
      return;
    }
    sel.innerHTML = '<option value="">-- Select Investor --</option>' +
      users.map(u =>
        `<option value="${u.id}">${u.full_name} (${u.email})</option>`
      ).join('');
  } catch (e) {
    console.error('[loadUsersForDropdown]', e);
    sel.innerHTML = '<option value="">Failed to load investors</option>';
  }
}

/* ═══════════════════════════════════════════════
   DEPOSITS — load list, filter, confirm, decline
   ═══════════════════════════════════════════════ */
let allDepositsList = [];
let currentDepositFilter = 'all';

async function loadAdminDeposits() {
  const tbody = document.getElementById('admin-deposits-tbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:2.5rem;">
    <i data-lucide="refresh-cw" class="spin"></i> Querying deposit ledger…</td></tr>`;
  if (window.lucide) lucide.createIcons({ root: tbody });

  try {
    const res = await apiFetch('/api/admin/deposits');
    if (!res.ok) throw new Error('Failed to load deposits');
    const data = await res.json();
    allDepositsList = data.data?.deposits || [];

    // Update metric cards
    const pendingCount = allDepositsList.filter(d => d.status === 'pending').length;
    const confirmedSum = allDepositsList
      .filter(d => d.status === 'confirmed')
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

    const statPending = document.getElementById('dep-stat-pending');
    const statVolume = document.getElementById('dep-stat-volume');
    const statTotal = document.getElementById('dep-stat-total');
    const tabPendingCount = document.getElementById('dep-pending-tab-count');

    if (statPending) statPending.textContent = pendingCount;
    if (tabPendingCount) tabPendingCount.textContent = pendingCount;
    if (statVolume) statVolume.textContent = fmtMoney(confirmedSum);
    if (statTotal) statTotal.textContent = allDepositsList.length;

    setupDepositFilterTabs();
    setupDepositSearch();
    renderDepositsTable();
  } catch (err) {
    showToast(err.message, 'error');
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:2rem;">
      Failed to load deposits: ${err.message}</td></tr>`;
  }
}

function renderDepositsTable() {
  const tbody = document.getElementById('admin-deposits-tbody');
  if (!tbody) return;

  const searchQuery = document.getElementById('admin-deposits-search')?.value.toLowerCase().trim() || '';

  const filtered = allDepositsList.filter(d => {
    // Status filter
    if (currentDepositFilter !== 'all' && d.status !== currentDepositFilter) {
      return false;
    }
    // Search query filter
    if (searchQuery) {
      const name = (d.full_name || '').toLowerCase();
      const email = (d.email || '').toLowerCase();
      const ref = (d.tx_ref || '').toLowerCase();
      const proof = (d.gateway_ref || '').toLowerCase();
      const method = (d.method || '').toLowerCase();
      return name.includes(searchQuery) || email.includes(searchQuery) || ref.includes(searchQuery) || proof.includes(searchQuery) || method.includes(searchQuery);
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:2.5rem;">
      No deposit records found matching criteria.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    // Pretty method channel formatting
    let channelLabel = (d.method || 'Unknown').replace(/_/g, ' ').toUpperCase();
    if (d.method === 'apple_card') channelLabel = ' APPLE CARD';
    if (d.method === 'btc') channelLabel = '₿ BITCOIN';
    if (d.method === 'crypto') channelLabel = '₮ CRYPTO (USDT)';
    if (d.method === 'connect_card') channelLabel = '💳 CONNECT CARD';

    // Pretty Proof display
    const proofText = d.gateway_ref || 'Direct Settlement';
    const isPending = d.status === 'pending';

    return `
      <tr>
        <td style="font-family:monospace;font-size:0.82rem;font-weight:700;color:var(--accent);">${d.tx_ref || '-'}</td>
        <td>
          <div style="font-weight:700;color:#FFFFFF;">${d.full_name}</div>
          <div style="font-size:0.75rem;color:var(--muted);">${d.email}</div>
        </td>
        <td style="font-family:var(--font-display);font-weight:800;font-size:0.95rem;color:#FFFFFF;">${fmtMoney(d.amount)}</td>
        <td>
          <span class="badge ${d.method === 'btc' || d.method === 'crypto' ? 'badge-accent' : 'badge-muted'}" style="font-size:0.75rem;font-weight:700;">
            ${channelLabel}
          </span>
        </td>
        <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escAttr(proofText)}">
          <span style="font-family:monospace;font-size:0.78rem;color:var(--muted);background:var(--surface2);padding:0.2rem 0.4rem;border-radius:4px;border:1px solid var(--border);">
            ${escAttr(proofText.substring(0, 26))}${proofText.length > 26 ? '…' : ''}
          </span>
        </td>
        <td>
          <span class="badge ${d.status === 'confirmed' ? 'badge-success' : (d.status === 'rejected' ? 'badge-danger' : 'badge-warning')}">
            ${d.status.toUpperCase()}
          </span>
        </td>
        <td style="color:var(--muted);font-size:0.8rem;">${fmtDate(d.created_at)}</td>
        <td>
          <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
            ${isPending ? `
              <button class="btn btn-primary btn-sm btn-confirm-dep" data-id="${d.id}" data-ref="${d.tx_ref}" data-amount="${d.amount}" data-name="${escAttr(d.full_name)}" style="padding:0.35rem 0.65rem; font-size:0.8rem;">
                <i data-lucide="check-circle"></i> Confirm
              </button>
              <button class="btn btn-outline btn-sm btn-reject-dep" data-id="${d.id}" data-name="${escAttr(d.full_name)}" style="color:var(--danger);border-color:rgba(255,69,58,0.4);padding:0.35rem 0.55rem; font-size:0.8rem;" title="Decline Deposit">
                <i data-lucide="slash"></i> Decline
              </button>
            ` : `
              <span style="font-size:0.78rem;color:var(--muted);">${d.confirmed_at ? fmtDate(d.confirmed_at) : 'Processed'}</span>
            `}
            <button class="btn btn-ghost btn-sm btn-delete-dep" data-id="${d.id}"
              style="color:var(--danger);padding:0.35rem 0.5rem;" title="Delete Record">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (window.initIcons) initIcons(tbody);
  else if (window.lucide) lucide.createIcons({ root: tbody });

  // Attach Confirm Action
  tbody.querySelectorAll('.btn-confirm-dep').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      const amount = btn.getAttribute('data-amount');

      if (!confirm(`Confirm deposit of ${fmtMoney(amount)} for ${name} and credit wallet immediately?`)) {
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<i data-lucide="refresh-cw" class="spin"></i> Crediting…';
      if (window.lucide) lucide.createIcons({ root: btn });

      try {
        const cRes = await apiFetch(`/api/admin/deposits/${id}/confirm`, { method: 'PATCH' });
        const cData = await cRes.json();
        if (!cRes.ok) throw new Error(cData.message || 'Confirmation failed');

        showToast(`Deposit confirmed! ${fmtMoney(amount)} credited to ${name}.`, 'success');
        await loadAdminDeposits();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="check-circle"></i> Confirm';
        if (window.lucide) lucide.createIcons({ root: btn });
      }
    });
  });

  // Attach Decline Action
  tbody.querySelectorAll('.btn-reject-dep').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      const reason = prompt(`Enter reason for declining deposit from ${name}:`, 'Invalid payment transaction hash or unconfirmed block');
      if (reason === null) return;

      btn.disabled = true;
      btn.innerHTML = 'Declining…';

      try {
        const rRes = await apiFetch(`/api/admin/deposits/${id}/reject`, {
          method: 'PATCH',
          body: JSON.stringify({ note: reason })
        });
        const rData = await rRes.json();
        if (!rRes.ok) throw new Error(rData.message || 'Decline failed');

        showToast('Deposit declined and investor notified.', 'info');
        await loadAdminDeposits();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="slash"></i> Decline';
      }
    });
  });

  // Attach Delete Action
  tbody.querySelectorAll('.btn-delete-dep').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Permanently delete this deposit audit record? This cannot be undone.')) return;
      const id = btn.getAttribute('data-id');
      btn.disabled = true;
      try {
        const dRes = await apiFetch(`/api/admin/deposits/${id}`, { method: 'DELETE' });
        if (!dRes.ok) {
          const err = await dRes.json();
          throw new Error(err.message || 'Delete failed');
        }
        showToast('Deposit record deleted.', 'success');
        await loadAdminDeposits();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
      }
    });
  });
}

function setupDepositFilterTabs() {
  const container = document.getElementById('deposit-filter-tabs');
  if (!container || container.dataset.wired) return;
  container.dataset.wired = 'true';

  container.querySelectorAll('.dep-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.dep-filter-btn').forEach(b => {
        b.classList.remove('btn-primary');
        b.classList.add('btn-outline');
      });
      btn.classList.add('btn-primary');
      btn.classList.remove('btn-outline');

      currentDepositFilter = btn.getAttribute('data-status');
      renderDepositsTable();
    });
  });
}

function setupDepositSearch() {
  const input = document.getElementById('admin-deposits-search');
  if (!input || input.dataset.wired) return;
  input.dataset.wired = 'true';

  input.addEventListener('input', () => {
    renderDepositsTable();
  });
}

/* ═══════════════════════════════════════════════
   DEPOSITS — manual inject modal
   ═══════════════════════════════════════════════ */
function setupManualDepositModal() {
  const modal   = document.getElementById('manual-deposit-modal');
  const form    = document.getElementById('manual-deposit-form');
  const openBtn = document.getElementById('btn-open-manual-deposit-modal');
  if (!modal || !form) return;

  openBtn?.addEventListener('click', () => {
    form.reset();
    modal.classList.add('active');
    if (window.initIcons) initIcons(modal);
  });

  modal.querySelectorAll('.close-manual-dep-modal').forEach(b =>
    b.addEventListener('click', () => modal.classList.remove('active'))
  );

  // Close on backdrop click
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('active');
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-manual-dep');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing…';

    const payload = {
      user_id: document.getElementById('manual-dep-user-select').value,
      amount:  parseFloat(document.getElementById('manual-dep-amount').value),
      method:  document.getElementById('manual-dep-method').value,
      status:  document.getElementById('manual-dep-status').value,
      note:    document.getElementById('manual-dep-note').value.trim()
    };

    if (!payload.user_id) {
      showToast('Please select an investor.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Credit Deposit';
      return;
    }

    try {
      const res  = await apiFetch('/api/admin/deposits/manual', {
        method: 'POST',
        body:   JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to inject deposit');

      const statusLabel = payload.status === 'confirmed' ? 'confirmed & credited' : 'queued as pending';
      showToast(`Deposit of ${fmtMoney(payload.amount)} ${statusLabel} successfully!`, 'success');
      modal.classList.remove('active');
      await loadAdminDeposits();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Credit Deposit';
    }
  });
}

/* ═══════════════════════════════════════════════
   WITHDRAWALS — load list
   ═══════════════════════════════════════════════ */
async function loadAdminWithdrawals() {
  const tbody = document.getElementById('admin-withdrawals-tbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:2rem;">
    Loading withdrawals…</td></tr>`;

  try {
    const res = await apiFetch('/api/admin/withdrawals');
    if (!res.ok) throw new Error('Failed to load withdrawals');
    const data = await res.json();
    const withdrawals = data.data?.withdrawals || [];

    if (withdrawals.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:2rem;">
        No withdrawal requests found.</td></tr>`;
      return;
    }

    tbody.innerHTML = withdrawals.map(w => {
      let detailSummary = '-';
      if (w.account_detail) {
        if (w.account_detail.bank_name) {
          detailSummary = `${w.account_detail.bank_name} · ${w.account_detail.account_number} (${w.account_detail.account_name})`;
        } else if (w.account_detail.wallet_address) {
          detailSummary = `${w.account_detail.network || 'CRYPTO'}: ${w.account_detail.wallet_address.substring(0, 10)}…`;
        } else {
          detailSummary = JSON.stringify(w.account_detail).substring(0, 48) + '…';
        }
      }

      const canProcess = w.status === 'pending' || w.status === 'processing';

      return `
        <tr>
          <td>
            <div style="font-weight:600;">${w.full_name}</div>
            <div style="font-size:0.75rem;color:var(--muted);">${w.email}</div>
          </td>
          <td style="font-family:var(--font-display);font-weight:700;">${fmtMoney(w.amount)}</td>
          <td><span style="text-transform:uppercase;font-size:0.8rem;color:var(--muted);">${w.method.replace('_', ' ')}</span></td>
          <td style="font-size:0.82rem;color:var(--fg);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"
              title="${detailSummary}">${detailSummary}</td>
          <td><span class="badge badge-${w.status}">${w.status}</span></td>
          <td style="color:var(--muted);font-size:0.82rem;">${fmtDate(w.created_at)}</td>
          <td style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            ${canProcess ? `
              <button class="btn btn-outline btn-sm open-with-action"
                data-id="${w.id}"
                data-name="${escAttr(w.full_name)}"
                data-amount="${w.amount}"
                data-detail='${JSON.stringify(w.account_detail || {})}'>
                <i data-lucide="edit-3"></i> Process
              </button>
            ` : `<span style="font-size:0.8rem;color:var(--muted);">${w.note || 'Completed'}</span>`}
            <button class="btn btn-ghost btn-sm btn-delete-with" data-id="${w.id}"
              style="color:var(--danger);padding:0.3rem 0.5rem;" title="Delete record">
              <i data-lucide="trash-2"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (window.initIcons) initIcons(tbody);
    else if (window.lucide) lucide.createIcons({ root: tbody });

    // Process buttons
    document.querySelectorAll('.open-with-action').forEach(btn => {
      btn.addEventListener('click', () => {
        const id     = btn.getAttribute('data-id');
        const name   = btn.getAttribute('data-name');
        const amt    = btn.getAttribute('data-amount');
        const detail = JSON.parse(btn.getAttribute('data-detail') || '{}');
        openWithdrawalProcessModal(id, name, amt, detail);
      });
    });

    // Delete withdrawal record buttons
    document.querySelectorAll('.btn-delete-with').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Permanently delete this withdrawal record? This cannot be undone.')) return;
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        try {
          const dRes = await apiFetch(`/api/admin/withdrawals/${id}`, { method: 'DELETE' });
          if (!dRes.ok) {
            const err = await dRes.json();
            throw new Error(err.message || 'Delete failed');
          }
          showToast('Withdrawal record deleted.', 'success');
          await loadAdminWithdrawals();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

  } catch (err) {
    showToast(err.message, 'error');
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:2rem;">
      Failed to load withdrawals.</td></tr>`;
  }
}

/* ═══════════════════════════════════════════════
   WITHDRAWALS — process modal
   ═══════════════════════════════════════════════ */
function openWithdrawalProcessModal(id, name, amount, detail) {
  const modal = document.getElementById('process-withdrawal-modal');
  if (!modal) return;

  document.getElementById('process-with-id').value       = id;
  document.getElementById('process-with-user').textContent  = name;
  document.getElementById('process-with-amount').textContent = fmtMoney(amount);
  document.getElementById('process-with-detail').textContent = JSON.stringify(detail, null, 2);

  // Reset form state
  const noteInput = document.getElementById('process-note-input');
  const statusSel = document.getElementById('process-status-select');
  if (noteInput) noteInput.value = '';
  if (statusSel) statusSel.value = 'paid';

  modal.classList.add('active');
}

function setupWithdrawalActionModal() {
  const modal = document.getElementById('process-withdrawal-modal');
  const form  = document.getElementById('process-withdrawal-form');
  if (!modal || !form) return;

  document.querySelectorAll('.close-process-modal').forEach(b =>
    b.addEventListener('click', () => modal.classList.remove('active'))
  );

  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('active');
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const id     = document.getElementById('process-with-id').value;
    const status = document.getElementById('process-status-select').value;
    const note   = document.getElementById('process-note-input').value.trim();

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
      const res = await apiFetch(`/api/admin/withdrawals/${id}/process`, {
        method: 'PATCH',
        body:   JSON.stringify({ status, note })
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Processing failed');
      }

      const labels = { paid: 'Marked as PAID', processing: 'Marked as PROCESSING', rejected: 'REJECTED & refunded' };
      showToast(labels[status] || `Status updated to ${status}`, 'success');
      modal.classList.remove('active');
      await loadAdminWithdrawals();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save Decision';
    }
  });
}

/* ═══════════════════════════════════════════════
   WITHDRAWALS — manual inject modal
   ═══════════════════════════════════════════════ */
function setupManualWithdrawalModal() {
  const modal   = document.getElementById('manual-withdrawal-modal');
  const form    = document.getElementById('manual-withdrawal-form');
  const openBtn = document.getElementById('btn-open-manual-withdrawal-modal');
  if (!modal || !form) return;

  openBtn?.addEventListener('click', () => {
    form.reset();
    modal.classList.add('active');
    if (window.initIcons) initIcons(modal);
  });

  modal.querySelectorAll('.close-manual-with-modal').forEach(b =>
    b.addEventListener('click', () => modal.classList.remove('active'))
  );

  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('active');
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-manual-with');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing…';

    const userId        = document.getElementById('manual-with-user-select').value;
    const amount        = parseFloat(document.getElementById('manual-with-amount').value);
    const method        = document.getElementById('manual-with-method').value;
    const status        = document.getElementById('manual-with-status').value;
    const accountRaw    = document.getElementById('manual-with-account').value.trim();
    const note          = document.getElementById('manual-with-note').value.trim();

    if (!userId) {
      showToast('Please select an investor.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Log Withdrawal';
      return;
    }

    // Parse account_detail — accept JSON or treat as plain string
    let account_detail = { info: accountRaw };
    if (accountRaw.startsWith('{')) {
      try { account_detail = JSON.parse(accountRaw); } catch (_) { /* keep plain */ }
    }

    const payload = { user_id: userId, amount, method, status, account_detail, note };

    try {
      const res  = await apiFetch('/api/admin/withdrawals/manual', {
        method: 'POST',
        body:   JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to log withdrawal');

      showToast(`Withdrawal of ${fmtMoney(amount)} logged as ${status.toUpperCase()}!`, 'success');
      modal.classList.remove('active');
      await loadAdminWithdrawals();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Log Withdrawal';
    }
  });
}

/* ═══════════════════════════════════════════════
   UTILITY — safe attribute escaping
   ═══════════════════════════════════════════════ */
function escAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
