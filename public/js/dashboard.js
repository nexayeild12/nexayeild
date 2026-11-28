/**
 * NexaYield - User Dashboard Logic
 * Stats, Canvas Chart, Active Investments, Recent Transactions
 */

let plansData = [];

document.addEventListener('DOMContentLoaded', async () => {
  // Check auth (strictly user portal)
  const token = localStorage.getItem('nexayield_token');
  const userJson = localStorage.getItem('nexayield_user');
  if (!token) {
    window.location.href = '/login.html';
    return;
  }
  if (userJson) {
    try {
      const u = JSON.parse(userJson);
      if (u.role === 'admin') {
        localStorage.removeItem('nexayield_token');
        localStorage.removeItem('nexayield_user');
        window.location.href = '/login.html';
        return;
      }
    } catch (_) {}
  }

  // Load Dashboard Data
  await loadUserData();
  await loadWithdrawalLockStatus();
  await loadActiveInvestments();
  await loadRecentTransactions();
  await loadPlansForModal();

  // Setup modal triggers
  setupInvestModal();
});

async function loadUserData() {
  try {
    const res = await apiFetch('/api/user/me');
    if (!res.ok) throw new Error('Session expired');
    const { data } = await res.json();
    const user = data.user;

    // Update greeting
    const greetEl = document.getElementById('user-greeting');
    if (greetEl) {
      greetEl.textContent = `Good morning, ${user.full_name.split(' ')[0]}`;
    }

    // Update balances
    const balEl = document.getElementById('stat-balance');
    if (balEl) balEl.textContent = fmtMoney(user.balance);

    const earnEl = document.getElementById('stat-earned');
    if (earnEl) earnEl.textContent = fmtMoney(user.total_earned);

    const depEl = document.getElementById('stat-deposited');
    if (depEl) depEl.textContent = fmtMoney(user.total_deposited);

    const withEl = document.getElementById('stat-withdrawn');
    if (withEl) withEl.textContent = fmtMoney(user.total_withdrawn);

    // Save updated user
    localStorage.setItem('nexayield_user', JSON.stringify(user));

    // Stats history for chart
    const statsRes = await apiFetch('/api/user/stats');
    if (statsRes.ok) {
      const statsJson = await statsRes.json();
      const activeCountEl = document.getElementById('stat-active-count');
      if (activeCountEl) {
        activeCountEl.textContent = statsJson.data.active_investments_count || '0';
      }
      renderPortfolioChart(statsJson.data.profit_history || []);
    }
  } catch (err) {
    console.error('Failed to load user info:', err);
  }
}

async function loadWithdrawalLockStatus() {
  const banner = document.getElementById('dash-withdrawal-lock-banner');
  if (!banner) return;
  try {
    const res = await apiFetch('/api/withdrawals/status');
    if (!res.ok) return;
    const { data } = await res.json();
    if (!data?.locked) {
      banner.style.display = 'none';
      return;
    }
    // ── KYC Pending Banner ──
    if (data.reason === 'kyc_pending' || (data.kyc_status && data.kyc_status !== 'verified')) {
      const isRejected = data.kyc_status === 'rejected';
      banner.style.cssText = `
        display:flex; align-items:flex-start; gap:1rem;
        background:rgba(255,95,126,0.07); border:1px solid rgba(255,95,126,0.3);
        border-radius:var(--r-md); padding:1rem 1.25rem; margin-bottom:1.5rem;
      `;
      banner.innerHTML = `
        <div style="flex-shrink:0;color:var(--danger);margin-top:0.1rem;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        </div>
        <div style="flex:1;">
          <div style="font-weight:700;color:var(--danger);font-size:0.9rem;margin-bottom:0.3rem;">
            ${isRejected ? 'KYC Verification Rejected' : 'Account Pending KYC Verification'}
          </div>
          <div style="font-size:0.82rem;color:var(--muted);line-height:1.6;">
            ${isRejected
              ? 'Your KYC verification was rejected. Contact support to resolve your account status.'
              : 'Your account is under review. Withdrawals will be enabled after admin verification.'}
          </div>
        </div>
        <a href="mailto:support@nexayield.com" style="flex-shrink:0;font-size:0.8rem;color:var(--accent);text-decoration:none;margin-top:0.1rem;white-space:nowrap;">Support →</a>
      `;
      return;
    }

    // ── Investment Lock Banner ──
    const hours    = data.hours_remaining || 0;
    const days     = Math.floor(hours / 24);
    const remH     = hours % 24;
    const timeStr  = days > 0 ? `${days}d ${remH}h` : `${hours}h`;
    const unlockAt = data.earliest_unlock
      ? new Date(data.earliest_unlock).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
      : 'Next cycle';

    banner.style.cssText = `
      display:flex; align-items:flex-start; gap:1rem;
      background:rgba(255,179,64,0.07); border:1px solid rgba(255,179,64,0.3);
      border-radius:var(--r-md); padding:1rem 1.25rem; margin-bottom:1.5rem;
    `;
    banner.innerHTML = `
      <div style="flex-shrink:0;color:var(--warning);margin-top:0.1rem;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      </div>
      <div style="flex:1;">
        <div style="font-weight:700;color:var(--warning);font-size:0.9rem;margin-bottom:0.3rem;">
          Withdrawal Locked — Active Investment Running
        </div>
        <div style="font-size:0.82rem;color:var(--muted);line-height:1.6;">
          ${data.active_investments} active plan${data.active_investments !== 1 ? 's' : ''} in progress
          (<strong style="color:var(--fg);">${data.plan_name || 'Investment'}</strong>).
          Funds unlock at <strong style="color:var(--fg);">${unlockAt}</strong>
          — <span style="color:var(--warning);font-weight:600;">${timeStr} remaining</span>.
        </div>
      </div>
      <a href="/withdraw.html" style="flex-shrink:0;font-size:0.8rem;color:var(--muted);text-decoration:none;margin-top:0.1rem;">View →</a>
    `;
  } catch (e) {
    console.error('Lock status error:', e);
  }
}

async function loadActiveInvestments() {
  const container = document.getElementById('active-investments-container');
  if (!container) return;

  try {
    const res = await apiFetch('/api/investments');
    const data = await res.json();
    const list = data.data?.investments || [];

    if (list.length === 0) {
      container.innerHTML = `
        <div class="card text-center" style="grid-column: 1 / -1; padding: 3rem 1.5rem;">
          <i data-lucide="layers" style="width: 48px; height: 48px; color: var(--dim); margin-bottom: 1rem;"></i>
          <h3 style="font-size: 1.15rem; margin-bottom: 0.5rem;">No Active Investments</h3>
          <p style="font-size: 0.88rem; color: var(--muted); margin-bottom: 1.5rem;">Start your first compounding cycle today with as little as $100.</p>
          <button class="btn btn-primary btn-md open-invest-modal" style="margin: 0 auto;">
            <i data-lucide="trending-up"></i>
            Create Investment
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ root: container });
      container.querySelector('.open-invest-modal')?.addEventListener('click', openInvestModal);
      return;
    }

    container.innerHTML = list.map(inv => {
      const nextDate = new Date(inv.next_cycle);
      const isDue = nextDate <= new Date();

      return `
        <div class="inv-card">
          <div class="inv-header">
            <div>
              <div class="inv-plan-name">${inv.plan_name}</div>
              <div class="inv-plan-rate">+${inv.plan_rate}% / 48 hrs</div>
            </div>
            <span class="badge ${inv.status === 'active' ? 'badge-success' : 'badge-muted'}">${inv.status}</span>
          </div>

          <div class="inv-metrics">
            <div>
              <div class="inv-metric-label">Principal</div>
              <div class="inv-metric-val">${fmtMoney(inv.principal)}</div>
            </div>
            <div>
              <div class="inv-metric-label">Current Value</div>
              <div class="inv-metric-val text-accent">${fmtMoney(inv.current_val)}</div>
            </div>
          </div>

          <div class="inv-footer">
            <span>Mode: <strong>${inv.compound ? 'Compound ∞' : 'Simple Payout'}</strong></span>
            <span>Next: <strong>${isDue ? 'Due Now' : fmtDate(inv.next_cycle)}</strong></span>
          </div>
        </div>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons({ root: container });
  } catch (err) {
    console.error('Failed to load investments:', err);
  }
}

async function loadRecentTransactions() {
  const tbody = document.getElementById('recent-tx-tbody');
  if (!tbody) return;

  try {
    const [depRes, withRes] = await Promise.all([
      apiFetch('/api/deposits'),
      apiFetch('/api/withdrawals')
    ]);

    const depData = await depRes.json();
    const withData = await withRes.json();

    const deposits = (depData.data?.deposits || []).map(d => ({
      type: 'Deposit',
      amount: d.amount,
      method: d.method,
      status: d.status,
      ref: d.tx_ref || `DEP-${d.id}`,
      date: d.created_at,
      isPositive: true
    }));

    const withdrawals = (withData.data?.withdrawals || []).map(w => ({
      type: 'Withdrawal',
      amount: w.amount,
      method: w.method,
      status: w.status,
      ref: `WTH-${w.id}`,
      date: w.created_at,
      isPositive: false
    }));

    const combined = [...deposits, ...withdrawals]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10);

    if (combined.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 2rem;">No transactions recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = combined.map(tx => `
      <tr>
        <td>
          <span style="font-weight: 600; color: ${tx.isPositive ? 'var(--accent)' : 'var(--danger)'}">
            ${tx.isPositive ? '+' : '-'}${tx.type}
          </span>
        </td>
        <td style="font-family: var(--font-display); font-weight: 700;">
          ${fmtMoney(tx.amount)}
        </td>
        <td><span style="text-transform: uppercase; font-size: 0.8rem; color: var(--muted);">${tx.method.replace('_', ' ')}</span></td>
        <td><span class="badge badge-${tx.status}">${tx.status}</span></td>
        <td style="color: var(--muted); font-size: 0.82rem;">${fmtDate(tx.date)}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Failed to load recent transactions:', err);
  }
}

// Canvas-based Portfolio Performance Chart (Lightweight, Smooth, No external dependency)
function renderPortfolioChart(history) {
  const canvas = document.getElementById('portfolioChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();

  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = rect.height;

  ctx.clearRect(0, 0, w, h);

  // Generate points or smooth sample data if history is short
  let points = [];
  if (history && history.length >= 2) {
    points = history.map(h => Number(h.amount));
  } else {
    // Elegant financial growth curve representation
    points = [120, 185, 240, 310, 420, 580, 710, 890, 1050, 1280];
  }

  const padding = { top: 25, right: 30, bottom: 35, left: 45 };
  const chartW = w - padding.left - padding.right;
  const chartH = h - padding.top - padding.bottom;

  const minVal = Math.min(...points) * 0.9;
  const maxVal = Math.max(...points) * 1.1;

  // Grid lines
  ctx.strokeStyle = '#262626';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(w - padding.right, y);
    ctx.stroke();

    // Labels
    const val = maxVal - ((maxVal - minVal) / 4) * i;
    ctx.fillStyle = '#737373';
    ctx.font = '10px "DM Sans", sans-serif';
    ctx.fillText('$' + Math.round(val), 8, y + 3);
  }

  // Draw smooth path
  const coords = points.map((p, idx) => {
    const x = padding.left + (chartW / (points.length - 1)) * idx;
    const y = padding.top + chartH - ((p - minVal) / (maxVal - minVal)) * chartH;
    return { x, y };
  });

  // Gradient fill area
  const gradient = ctx.createLinearGradient(0, padding.top, 0, h - padding.bottom);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0.00)');

  ctx.beginPath();
  ctx.moveTo(coords[0].x, h - padding.bottom);
  ctx.lineTo(coords[0].x, coords[0].y);

  for (let i = 0; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    const yc = (coords[i].y + coords[i + 1].y) / 2;
    ctx.quadraticCurveTo(coords[i].x, coords[i].y, xc, yc);
  }
  ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].y);
  ctx.lineTo(coords[coords.length - 1].x, h - padding.bottom);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Line stroke
  ctx.beginPath();
  ctx.moveTo(coords[0].x, coords[0].y);
  for (let i = 0; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    const yc = (coords[i].y + coords[i + 1].y) / 2;
    ctx.quadraticCurveTo(coords[i].x, coords[i].y, xc, yc);
  }
  ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].y);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Draw points
  coords.forEach((c) => {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

// Plans and New Investment Modal
async function loadPlansForModal() {
  try {
    const res = await apiFetch('/api/plans');
    const data = await res.json();
    plansData = data.data?.plans || [];

    const planSelect = document.getElementById('modal-plan-select');
    if (planSelect && plansData.length > 0) {
      planSelect.innerHTML = plansData.map(p => `
        <option value="${p.id}" data-rate="${p.rate}" data-min="${p.min_amount}" data-max="${p.max_amount || 999999}">
          ${p.name} (+${p.rate}% / 48 hrs) — Min: $${Number(p.min_amount).toLocaleString()}
        </option>
      `).join('');
      updatePlanLimits();
    }
  } catch (err) {
    console.error('Failed to load plans:', err);
  }
}

function updatePlanLimits() {
  const planSelect = document.getElementById('modal-plan-select');
  const limitsEl = document.getElementById('modal-plan-limits');
  if (!planSelect || !limitsEl) return;

  const opt = planSelect.selectedOptions[0];
  if (!opt) return;

  const min = opt.getAttribute('data-min');
  const max = opt.getAttribute('data-max');
  const rate = opt.getAttribute('data-rate');

  limitsEl.textContent = `Tier yields +${rate}% every 48 hours. Deposit min: $${Number(min).toLocaleString()}${max < 900000 ? `, max: $${Number(max).toLocaleString()}` : ''}`;
}

function openInvestModal() {
  const modal = document.getElementById('invest-modal');
  if (modal) modal.classList.add('active');
}

function closeInvestModal() {
  const modal = document.getElementById('invest-modal');
  if (modal) modal.classList.remove('active');
}

function setupInvestModal() {
  document.querySelectorAll('.open-invest-modal').forEach(btn => {
    btn.addEventListener('click', openInvestModal);
  });

  document.querySelectorAll('.close-invest-modal').forEach(btn => {
    btn.addEventListener('click', closeInvestModal);
  });

  const planSelect = document.getElementById('modal-plan-select');
  if (planSelect) {
    planSelect.addEventListener('change', updatePlanLimits);
  }

  const form = document.getElementById('invest-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const plan_id = Number(document.getElementById('modal-plan-select').value);
      const amount = Number(document.getElementById('modal-invest-amount').value);
      const compound = document.getElementById('modal-compound-toggle')?.checked || false;

      if (!amount || amount <= 0) {
        showToast('Please enter a valid investment amount', 'error');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Processing...';

      try {
        const res = await apiFetch('/api/investments', {
          method: 'POST',
          body: JSON.stringify({ plan_id, amount, compound })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Investment failed');

        showToast('Investment activated successfully!', 'success');
        closeInvestModal();
        form.reset();
        await loadUserData();
        await loadActiveInvestments();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Confirm & Invest';
      }
    });
  }
}

