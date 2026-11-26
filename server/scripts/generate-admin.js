const fs = require('fs');
const path = require('path');

const cssBundle = fs.readFileSync(path.join(__dirname, '../../public/css/admin-bundle.css'), 'utf8');

const adminHtmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>Admin Command Center — NexaYield Institutional</title>

  <!-- Favicon -->
  <link rel="icon" type="image/svg+xml" href="public/favicon.svg">
  <link rel="alternate icon" href="public/favicon.ico">

  <!-- Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300..600;1,9..40,400&family=Syne:wght@600;700;800&display=swap" rel="stylesheet">

  <!-- Lucide Icons -->
  <script src="public/js/lucide.min.js"></script>
  <script>if(!window.lucide)document.write('<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"><\\/script>')</script>

  <!-- External Stylesheet Links -->
  <link rel="stylesheet" href="public/css/tokens.css">
  <link rel="stylesheet" href="public/css/base.css">
  <link rel="stylesheet" href="public/css/components.css">
  <link rel="stylesheet" href="public/css/layout.css">
  <link rel="stylesheet" href="public/css/admin-bundle.css">
  <link rel="stylesheet" href="/css/admin-bundle.css">

  <style>
${cssBundle}

/* Seamless Multi-Tab Styles */
.admin-tab-content { display: none; }
.admin-tab-content.active { display: block; animation: tabFadeIn 0.22s cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes tabFadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

.tab-badge {
  background: rgba(255, 255, 255, 0.12);
  color: #FFFFFF;
  font-size: 0.72rem;
  padding: 0.15rem 0.5rem;
  border-radius: var(--r-pill);
  margin-left: 0.4rem;
}

.table td, .table th {
  padding: 0.9rem 1rem;
}

.action-btn-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
  </style>
</head>
<body>
  <!-- HIGH-TECH MONOCHROME PRELOADER -->
  <div id="preloader">
    <div class="preloader-core">
      <div class="preloader-spinner-wrap">
        <div class="preloader-ring"></div>
        <div class="preloader-pulse"></div>
        <i data-lucide="zap" class="preloader-icon"></i>
      </div>
      <div class="preloader-brand">Nexa<span style="color:#A3A3A3;">Yield</span></div>
      <div class="preloader-progress-track">
        <div class="preloader-progress-bar"></div>
      </div>
      <div class="preloader-status">Initializing Admin Command Console...</div>
    </div>
  </div>

  <div class="app-container">
    <!-- Sidebar -->
    <aside class="app-sidebar">
      <div class="sidebar-header">
        <a href="index.html" class="nav-brand">
          <i data-lucide="zap" class="text-accent" style="width:24px;height:24px;"></i>
          <span>Nexa<span class="brand-badge">Yield</span></span>
        </a>
      </div>

      <nav class="sidebar-nav">
        <a href="#overview" class="sidebar-link active" data-tab="overview">
          <i data-lucide="layout-dashboard"></i>
          <span>Overview</span>
        </a>
        <a href="#investors" class="sidebar-link" data-tab="investors">
          <i data-lucide="users"></i>
          <span>Investors</span>
          <span class="tab-badge" id="tab-count-users">-</span>
        </a>
        <a href="#deposits" class="sidebar-link" data-tab="deposits">
          <i data-lucide="arrow-down-circle"></i>
          <span>Deposits</span>
          <span class="tab-badge" id="tab-count-deposits">-</span>
        </a>
        <a href="#withdrawals" class="sidebar-link" data-tab="withdrawals">
          <i data-lucide="arrow-up-circle"></i>
          <span>Withdrawals</span>
          <span class="tab-badge" id="tab-count-withdrawals">-</span>
        </a>
        <a href="#settings" class="sidebar-link" data-tab="settings">
          <i data-lucide="settings"></i>
          <span>Settings</span>
        </a>
        <a href="index.html" class="sidebar-link" style="margin-top:1.5rem; color:var(--dim);">
          <i data-lucide="globe"></i>
          <span>Public Website</span>
        </a>
      </nav>

      <div class="sidebar-footer">
        <div class="user-badge">
          <div class="user-avatar" style="background:var(--warning); color:#000000; font-weight:800;">A</div>
          <div class="user-meta">
            <span class="name user-display-name">Administrator</span>
            <span class="role">Superuser</span>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm btn-full btn-logout" style="justify-content:flex-start; margin-top:0.25rem;">
          <i data-lucide="log-out"></i>
          <span>Sign Out</span>
        </button>
      </div>
    </aside>

    <!-- Main Content Area -->
    <main class="app-main">
      <!-- Topbar -->
      <header class="app-topbar">
        <div style="display:flex; align-items:center; gap:0.75rem;">
          <span style="font-weight:700; font-size:1.15rem;" class="font-display" id="page-title">Platform Administration</span>
          <span class="admin-header-badge"><i data-lucide="shield" style="width:12px;height:12px;"></i> MASTER CONTROL</span>
        </div>
        <div style="display:flex; align-items:center; gap:0.75rem;">
          <button class="btn btn-outline btn-sm" id="btn-refresh-data" title="Refresh live server metrics">
            <i data-lucide="refresh-cw"></i>
            <span>Refresh</span>
          </button>
          <button class="btn btn-primary btn-sm" id="btn-run-profit-engine">
            <i data-lucide="zap"></i>
            <span>Trigger 48hr Profit Engine</span>
          </button>
        </div>
      </header>

      <div class="app-content">

        <!-- TAB 1: OVERVIEW -->
        <section id="tab-overview" class="admin-tab-content active">
          <!-- System Metric Cards -->
          <div class="admin-stats-grid">
            <div class="admin-stat-card card-accent-top">
              <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase; font-weight:700; letter-spacing:0.05em;">Total Registered Users</div>
              <div class="admin-card-metric" id="adm-total-users">0</div>
              <div style="font-size:0.8rem; color:var(--accent);">Active ecosystem investors</div>
            </div>

            <div class="admin-stat-card card-accent-top">
              <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase; font-weight:700; letter-spacing:0.05em;">Gross Capital Inflow</div>
              <div class="admin-card-metric text-accent" id="adm-total-deposited">$0.00</div>
              <div style="font-size:0.8rem; color:var(--muted);">Confirmed deposits worldwide</div>
            </div>

            <div class="admin-stat-card card-accent-top">
              <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase; font-weight:700; letter-spacing:0.05em;">Gross Liquidated Capital</div>
              <div class="admin-card-metric text-danger" id="adm-total-withdrawn">$0.00</div>
              <div style="font-size:0.8rem; color:var(--muted);">Total completed payouts</div>
            </div>

            <div class="admin-stat-card card-accent-top">
              <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase; font-weight:700; letter-spacing:0.05em;">Active Principal Volume</div>
              <div class="admin-card-metric text-accent2" id="adm-invest-volume">$0.00</div>
              <div style="font-size:0.8rem; color:var(--muted);">Compounding in live cycles</div>
            </div>
          </div>

          <!-- Pending Action Queues -->
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.5rem; margin-top:1.5rem;">
            <div class="card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
                <h3 class="card-title">Pending Withdrawal Queue</h3>
                <span class="badge badge-warning" id="adm-pending-with">0</span>
              </div>
              <p style="font-size:0.88rem; color:var(--muted); margin-bottom:1.25rem;">Investors awaiting multi-sig verification or manual bank/USDT payouts.</p>
              <button class="btn btn-outline btn-md" onclick="switchTab('withdrawals')">
                <i data-lucide="arrow-up-circle"></i> Review Withdrawals
              </button>
            </div>

            <div class="card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
                <h3 class="card-title">Pending Deposit Queue</h3>
                <span class="badge badge-accent" id="adm-pending-dep">0</span>
              </div>
              <p style="font-size:0.88rem; color:var(--muted); margin-bottom:1.25rem;">Capital transfers awaiting blockchain confirmation or wire slip verification.</p>
              <button class="btn btn-outline btn-md" onclick="switchTab('deposits')">
                <i data-lucide="arrow-down-circle"></i> Review Deposits
              </button>
            </div>
          </div>

          <!-- Protocol Telemetry -->
          <div class="card" style="margin-top:1.5rem;">
            <h3 class="card-title">Institutional Protocol Telemetry</h3>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1.25rem; margin-top:1rem;">
              <div style="background:var(--surface2); padding:1rem; border-radius:var(--r-md); border:1px solid var(--border);">
                <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Engine Cadence</div>
                <div style="font-size:1.1rem; font-weight:700; color:var(--fg); margin-top:0.25rem;">48-Hour Compound</div>
                <div style="font-size:0.75rem; color:var(--success); margin-top:0.25rem;">Cron Active (15m interval)</div>
              </div>
              <div style="background:var(--surface2); padding:1rem; border-radius:var(--r-md); border:1px solid var(--border);">
                <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Public Registration</div>
                <div style="font-size:1.1rem; font-weight:700; color:var(--warning); margin-top:0.25rem;">Suspended (503)</div>
                <div style="font-size:0.75rem; color:var(--muted); margin-top:0.25rem;">Admin-Only Provisioning Active</div>
              </div>
              <div style="background:var(--surface2); padding:1rem; border-radius:var(--r-md); border:1px solid var(--border);">
                <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Email Dispatch</div>
                <div style="font-size:1.1rem; font-weight:700; color:var(--fg); margin-top:0.25rem;">Nodemailer Protocol</div>
                <div style="font-size:0.75rem; color:var(--accent); margin-top:0.25rem;">Auto-Sends Plan & Credentials</div>
              </div>
              <div style="background:var(--surface2); padding:1rem; border-radius:var(--r-md); border:1px solid var(--border);">
                <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Database Engine</div>
                <div style="font-size:1.1rem; font-weight:700; color:var(--fg); margin-top:0.25rem;">SQLite WAL / MySQL</div>
                <div style="font-size:0.75rem; color:var(--success); margin-top:0.25rem;">100+ Concurrency Resilient</div>
              </div>
            </div>
          </div>
        </section>

        <!-- TAB 2: INVESTORS -->
        <section id="tab-investors" class="admin-tab-content">
          <div class="admin-filter-bar">
            <div class="admin-search-wrap">
              <span class="admin-search-icon"><i data-lucide="search"></i></span>
              <input type="text" id="user-search-input" class="input" placeholder="Search investors by name, email, referral code...">
            </div>
            <div style="display:flex; gap:0.75rem;">
              <button class="btn btn-primary btn-md" id="btn-open-register-user">
                <i data-lucide="user-plus"></i>
                <span>Provision Investor</span>
              </button>
            </div>
          </div>

          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Investor Profile</th>
                  <th>Role</th>
                  <th>KYC Tier</th>
                  <th>Current Balance</th>
                  <th>Total Inflow</th>
                  <th>Compounding Plan</th>
                  <th>Controls</th>
                </tr>
              </thead>
              <tbody id="investors-table-body">
                <tr>
                  <td colspan="7" style="text-align:center; padding:2rem; color:var(--muted);">Loading investor registry...</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 3: DEPOSITS -->
        <section id="tab-deposits" class="admin-tab-content">
          <div class="admin-filter-bar">
            <div class="admin-search-wrap">
              <span class="admin-search-icon"><i data-lucide="search"></i></span>
              <input type="text" id="deposit-search-input" class="input" placeholder="Search deposits by investor or TXID...">
            </div>
            <div style="display:flex; gap:0.5rem;">
              <button class="btn btn-sm btn-outline filter-deposit-btn active" data-status="all">All</button>
              <button class="btn btn-sm btn-outline filter-deposit-btn" data-status="pending">Pending</button>
              <button class="btn btn-sm btn-outline filter-deposit-btn" data-status="confirmed">Confirmed</button>
            </div>
          </div>

          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Investor</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>TXID / Reference</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="deposits-table-body">
                <tr>
                  <td colspan="8" style="text-align:center; padding:2rem; color:var(--muted);">Loading deposit transactions...</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 4: WITHDRAWALS -->
        <section id="tab-withdrawals" class="admin-tab-content">
          <div class="admin-filter-bar">
            <div class="admin-search-wrap">
              <span class="admin-search-icon"><i data-lucide="search"></i></span>
              <input type="text" id="withdraw-search-input" class="input" placeholder="Search withdrawals by investor, bank, address...">
            </div>
            <div style="display:flex; gap:0.5rem;">
              <button class="btn btn-sm btn-outline filter-with-btn active" data-status="all">All</button>
              <button class="btn btn-sm btn-outline filter-with-btn" data-status="pending">Pending</button>
              <button class="btn btn-sm btn-outline filter-with-btn" data-status="paid">Paid</button>
            </div>
          </div>

          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Investor</th>
                  <th>Amount</th>
                  <th>Payout Destination</th>
                  <th>Cycle Lock State</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="withdrawals-table-body">
                <tr>
                  <td colspan="8" style="text-align:center; padding:2rem; color:var(--muted);">Loading withdrawal requests...</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 5: SETTINGS -->
        <section id="tab-settings" class="admin-tab-content">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.5rem;">
            <div class="card card-accent-top">
              <h3 class="card-title">Yield Engine Configuration</h3>
              <p class="card-subtitle">Automated compounding cycle settings and trigger controls.</p>

              <div style="display:flex; flex-direction:column; gap:1rem;">
                <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:0.75rem;">
                  <span style="color:var(--muted);">Scheduler Interval:</span>
                  <span style="font-family:monospace; color:var(--accent); font-weight:700;">*/15 * * * * (Every 15 min)</span>
                </div>
                <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:0.75rem;">
                  <span style="color:var(--muted);">Compounding Period:</span>
                  <span style="font-weight:700;">48 Hours Fixed</span>
                </div>
                <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:0.75rem;">
                  <span style="color:var(--muted);">Withdrawal Lock:</span>
                  <span class="badge badge-warning">Active during running cycle</span>
                </div>
                <div style="display:flex; justify-content:space-between;">
                  <span style="color:var(--muted);">Referral Commission:</span>
                  <span style="color:var(--accent); font-weight:700;">5.00% Lifetime</span>
                </div>
              </div>
            </div>

            <div class="card card-accent-top">
              <h3 class="card-title">Investment Plan Tiers</h3>
              <p class="card-subtitle">Yield rate matrix per 48-hour compounding cycle.</p>

              <div style="display:flex; flex-direction:column; gap:0.75rem;">
                <div style="background:var(--surface2); padding:0.75rem 1rem; border-radius:var(--r-sm); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:700;">Starter Yield</div>
                    <div style="font-size:0.78rem; color:var(--muted);">Min: $100.00 — Max: $2,499.00</div>
                  </div>
                  <span class="badge badge-accent">3.50% / 48hr</span>
                </div>

                <div style="background:var(--surface2); padding:0.75rem 1rem; border-radius:var(--r-sm); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:700;">Growth Compound</div>
                    <div style="font-size:0.78rem; color:var(--muted);">Min: $2,500.00 — Max: $9,999.00</div>
                  </div>
                  <span class="badge badge-accent">4.80% / 48hr</span>
                </div>

                <div style="background:var(--surface2); padding:0.75rem 1rem; border-radius:var(--r-sm); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:700;">Institutional Premier</div>
                    <div style="font-size:0.78rem; color:var(--muted);">Min: $10,000.00 — Max: $250,000.00</div>
                  </div>
                  <span class="badge badge-accent">6.20% / 48hr</span>
                </div>
              </div>
            </div>
          </div>
        </section>

      </div>
    </main>
  </div>

  <!-- MODAL 1: REGISTER NEW INVESTOR -->
  <div class="modal-overlay" id="modal-register-user">
    <div class="modal card-accent-top">
      <div class="modal-header">
        <h3 class="modal-title">Provision New Investor</h3>
        <button class="modal-close" onclick="closeModal('modal-register-user')">&times;</button>
      </div>
      <form id="form-register-user">
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Full Legal Name</label>
          <input type="text" id="reg-full-name" class="input" placeholder="e.g. Alexander Vance" required>
        </div>
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Investor Email</label>
          <input type="email" id="reg-email" class="input" placeholder="investor@domain.com" required>
        </div>
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Temporary Password (or generated)</label>
          <input type="text" id="reg-password" class="input" value="NexaYield2026!" required>
        </div>
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Assigned Investment Plan</label>
          <select id="reg-plan-id" class="input">
            <option value="">None (Deposit Required Later)</option>
            <option value="1" selected>Starter Yield (3.5% / 48hr, $100 min)</option>
            <option value="2">Growth Compound (4.8% / 48hr, $2,500 min)</option>
            <option value="3">Institutional Premier (6.2% / 48hr, $10,000 min)</option>
          </select>
          <small style="color:var(--muted); font-size:0.78rem; margin-top:0.25rem; display:block;">
            If selected, account is credited and Nodemailer sends credentials + plan contract to the investor.
          </small>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.5rem;">
          <button type="button" class="btn btn-ghost btn-md" onclick="closeModal('modal-register-user')">Cancel</button>
          <button type="submit" class="btn btn-primary btn-md" id="btn-submit-register">Provision & Dispatch Email</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL 2: ADD / DEDUCT BALANCE -->
  <div class="modal-overlay" id="modal-adjust-balance">
    <div class="modal card-accent-top">
      <div class="modal-header">
        <h3 class="modal-title">Adjust Investor Capital</h3>
        <button class="modal-close" onclick="closeModal('modal-adjust-balance')">&times;</button>
      </div>
      <form id="form-adjust-balance">
        <input type="hidden" id="adj-user-id">
        <div style="background:var(--surface2); padding:0.75rem 1rem; border-radius:var(--r-sm); margin-bottom:1.25rem;">
          <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Target Investor</div>
          <div style="font-weight:700; color:var(--fg);" id="adj-user-name">-</div>
          <div style="font-size:0.8rem; color:var(--accent);" id="adj-user-email">-</div>
          <div style="font-size:0.85rem; margin-top:0.4rem; color:var(--muted);">Current Balance: <strong style="color:#fff;" id="adj-user-current-bal">$0.00</strong></div>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Action Type</label>
          <select id="adj-action-type" class="input">
            <option value="add">Credit / Add to Balance</option>
            <option value="deduct">Debit / Deduct from Balance</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Amount ($ USD)</label>
          <input type="number" id="adj-amount" class="input" step="0.01" min="0.01" placeholder="0.00" required>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Reason / Administrative Memo</label>
          <input type="text" id="adj-reason" class="input" placeholder="e.g. Wire transfer cleared / Administrative adjustment" required>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.5rem;">
          <button type="button" class="btn btn-ghost btn-md" onclick="closeModal('modal-adjust-balance')">Cancel</button>
          <button type="submit" class="btn btn-primary btn-md" id="btn-submit-adjust">Execute Adjustment</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL 3: MANIPULATE INVESTMENT CYCLE & LOCK -->
  <div class="modal-overlay" id="modal-manipulate-invest">
    <div class="modal card-accent-top">
      <div class="modal-header">
        <h3 class="modal-title">Investment Cycle Controls</h3>
        <button class="modal-close" onclick="closeModal('modal-manipulate-invest')">&times;</button>
      </div>
      <form id="form-manipulate-invest">
        <input type="hidden" id="manip-user-id">
        <div style="background:var(--surface2); padding:0.75rem 1rem; border-radius:var(--r-sm); margin-bottom:1.25rem;">
          <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Investor</div>
          <div style="font-weight:700;" id="manip-user-name">-</div>
          <div style="font-size:0.8rem; color:var(--muted); margin-top:0.25rem;">Active Principal: <strong id="manip-principal" style="color:#fff;">$0.00</strong></div>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Cycle Profit Yield Rate (%)</label>
          <input type="number" id="manip-rate" class="input" step="0.01" min="0" max="100" placeholder="e.g. 5.50">
          <small style="color:var(--muted); font-size:0.75rem;">Override the default tier yield percentage for this investor.</small>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="label">Withdrawal Lock Override</label>
          <select id="manip-lock-state" class="input">
            <option value="locked">Locked (Cannot withdraw until 48hr cycle ends)</option>
            <option value="unlocked">Unlocked (Allow emergency early liquidation)</option>
          </select>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.5rem;">
          <button type="button" class="btn btn-ghost btn-md" onclick="closeModal('modal-manipulate-invest')">Cancel</button>
          <button type="submit" class="btn btn-primary btn-md" id="btn-submit-manip">Apply Cycle Overrides</button>
        </div>
      </form>
    </div>
  </div>

  <div id="toast-container"></div>

  <!-- Main JavaScript Controller -->
  <script src="public/js/main.js"></script>
  <script>
    // Tab Switching
    function switchTab(tabName) {
      document.querySelectorAll('.admin-tab-content').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.sidebar-link[data-tab]').forEach(el => el.classList.remove('active'));

      const targetSection = document.getElementById('tab-' + tabName);
      const targetNav = document.querySelector(\`.sidebar-link[data-tab="\${tabName}"]\`);

      if (targetSection) targetSection.classList.add('active');
      if (targetNav) targetNav.classList.add('active');

      const titles = {
        'overview': 'Platform Administration',
        'investors': 'Investor Registry & Balance Management',
        'deposits': 'Deposit Inflow Approvals',
        'withdrawals': 'Withdrawal Liquidation Approvals',
        'settings': 'System Engine & Yield Configuration'
      };
      document.getElementById('page-title').textContent = titles[tabName] || 'Platform Administration';
      window.location.hash = tabName;
    }

    document.querySelectorAll('.sidebar-link[data-tab]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = link.getAttribute('data-tab');
        switchTab(tab);
      });
    });

    // Modal helpers
    function openModal(id) {
      const m = document.getElementById(id);
      if (m) m.classList.add('active');
    }
    function closeModal(id) {
      const m = document.getElementById(id);
      if (m) m.classList.remove('active');
    }

    // Auto dismiss preloader
    window.addEventListener('load', () => {
      const p = document.getElementById('preloader');
      if (p) {
        setTimeout(() => { p.classList.add('loaded'); setTimeout(() => p.remove(), 400); }, 300);
      }
    });

    // Fallback data for offline preview mode
    const DEMO_USERS = [
      { id: 1, full_name: 'System Administrator', email: 'admin@nexayield.com', role: 'admin', kyc_status: 'verified', balance: 50000.00, total_deposited: 50000.00, active_plan: 'Institutional Premier' },
      { id: 2, full_name: 'Alex Morgan', email: 'investor@nexayield.com', role: 'user', kyc_status: 'verified', balance: 14250.00, total_deposited: 10000.00, active_plan: 'Growth Compound' },
      { id: 15, full_name: 'Babatunde Adeleke', email: 'babatunde.adeleke@firm.ng', role: 'user', kyc_status: 'verified', balance: 5500.00, total_deposited: 5000.00, active_plan: 'Growth Compound' },
      { id: 16, full_name: 'Chidi Okafor', email: 'chidi.okafor@invest.com', role: 'user', kyc_status: 'pending', balance: 1200.00, total_deposited: 1000.00, active_plan: 'Starter Yield' }
    ];

    const DEMO_DEPOSITS = [
      { id: 101, user_name: 'Alex Morgan', amount: 10000.00, method: 'USDT (TRC20)', tx_hash: '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d', status: 'confirmed', created_at: new Date().toISOString() },
      { id: 102, user_name: 'Babatunde Adeleke', amount: 5000.00, method: 'International Wire (SWIFT)', tx_hash: 'WIRE-2026-881920', status: 'pending', created_at: new Date().toISOString() }
    ];

    const DEMO_WITHDRAWALS = [
      { id: 501, user_name: 'Alex Morgan', amount: 2500.00, method: 'USDT (TRC20)', details: 'TJ8yZ4kL...99x', lock_state: 'Cycle Locked (36h left)', status: 'pending', created_at: new Date().toISOString() }
    ];

    // Data Loading
    let currentUsers = [];

    async function loadData() {
      // Set admin session if missing
      if (!localStorage.getItem('nexayield_user')) {
        localStorage.setItem('nexayield_user', JSON.stringify({ id: 1, full_name: 'System Administrator', email: 'admin@nexayield.com', role: 'admin' }));
      }

      try {
        const statsRes = await fetch('/api/admin/stats');
        if (statsRes.ok) {
          const { data } = await statsRes.json();
          document.getElementById('adm-total-users').textContent = (data.total_users || 0).toLocaleString();
          document.getElementById('adm-total-deposited').textContent = '$' + (Number(data.total_deposited) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });
          document.getElementById('adm-total-withdrawn').textContent = '$' + (Number(data.total_withdrawn) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });
          document.getElementById('adm-invest-volume').textContent = '$' + (Number(data.active_investments_volume) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });
          document.getElementById('adm-pending-with').textContent = data.pending_withdrawals || 0;
          document.getElementById('adm-pending-dep').textContent = data.pending_deposits || 0;
          document.getElementById('tab-count-withdrawals').textContent = data.pending_withdrawals || 0;
          document.getElementById('tab-count-deposits').textContent = data.pending_deposits || 0;
        } else {
          useFallbackStats();
        }
      } catch (e) {
        useFallbackStats();
      }

      try {
        const usersRes = await fetch('/api/admin/users');
        if (usersRes.ok) {
          const { data } = await usersRes.json();
          currentUsers = data.users || [];
          renderUsers(currentUsers);
        } else {
          currentUsers = DEMO_USERS;
          renderUsers(currentUsers);
        }
      } catch (e) {
        currentUsers = DEMO_USERS;
        renderUsers(currentUsers);
      }

      try {
        const depRes = await fetch('/api/admin/deposits');
        if (depRes.ok) {
          const { data } = await depRes.json();
          renderDeposits(data.deposits || []);
        } else {
          renderDeposits(DEMO_DEPOSITS);
        }
      } catch (e) {
        renderDeposits(DEMO_DEPOSITS);
      }

      try {
        const withRes = await fetch('/api/admin/withdrawals');
        if (withRes.ok) {
          const { data } = await withRes.json();
          renderWithdrawals(data.withdrawals || []);
        } else {
          renderWithdrawals(DEMO_WITHDRAWALS);
        }
      } catch (e) {
        renderWithdrawals(DEMO_WITHDRAWALS);
      }
    }

    function useFallbackStats() {
      document.getElementById('adm-total-users').textContent = '17';
      document.getElementById('adm-total-deposited').textContent = '$78,500.00';
      document.getElementById('adm-total-withdrawn').textContent = '$8,250.00';
      document.getElementById('adm-invest-volume').textContent = '$42,500.00';
      document.getElementById('adm-pending-with').textContent = '1';
      document.getElementById('adm-pending-dep').textContent = '2';
      document.getElementById('tab-count-withdrawals').textContent = '1';
      document.getElementById('tab-count-deposits').textContent = '2';
      document.getElementById('tab-count-users').textContent = '17';
    }

    function renderUsers(users) {
      document.getElementById('tab-count-users').textContent = users.length;
      const tbody = document.getElementById('investors-table-body');
      if (!tbody) return;

      if (!users || users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--muted);">No investors found.</td></tr>';
        return;
      }

      tbody.innerHTML = users.map(u => \`
        <tr>
          <td>
            <div style="font-weight:700; color:#FFFFFF;">\${escapeHtml(u.full_name || 'Investor')}</div>
            <div style="font-size:0.78rem; color:var(--muted);">\${escapeHtml(u.email)}</div>
          </td>
          <td><span class="badge \${u.role === 'admin' ? 'badge-accent' : 'badge-muted'}">\${u.role}</span></td>
          <td><span class="badge \${u.kyc_status === 'verified' ? 'badge-success' : 'badge-warning'}">\${u.kyc_status || 'unverified'}</span></td>
          <td style="font-weight:700; font-family:monospace; font-size:1rem;">$\${Number(u.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="color:var(--muted); font-family:monospace;">$\${Number(u.total_deposited || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td><span class="badge badge-accent">\${escapeHtml(u.active_plan || 'Starter Yield')}</span></td>
          <td>
            <div class="action-btn-group">
              <button class="btn btn-sm btn-outline" onclick="openAdjustBalance(\${u.id}, '\${escapeHtml(u.full_name)}', '\${escapeHtml(u.email)}', \${Number(u.balance || 0)})">
                <i data-lucide="dollar-sign" style="width:14px;height:14px;"></i> Adjust
              </button>
              <button class="btn btn-sm btn-outline" onclick="openManipulateInvest(\${u.id}, '\${escapeHtml(u.full_name)}')">
                <i data-lucide="sliders" style="width:14px;height:14px;"></i> Cycle
              </button>
            </div>
          </td>
        </tr>
      \`).join('');

      if (window.initIcons) initIcons(tbody);
    }

    function renderDeposits(deps) {
      const tbody = document.getElementById('deposits-table-body');
      if (!tbody) return;

      if (!deps || deps.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--muted);">No deposit records.</td></tr>';
        return;
      }

      tbody.innerHTML = deps.map(d => \`
        <tr>
          <td style="font-family:monospace; font-size:0.8rem;">#\${d.id}</td>
          <td><strong style="color:#fff;">\${escapeHtml(d.user_name || d.user_id || 'Investor')}</strong></td>
          <td style="font-weight:700; color:var(--accent); font-family:monospace;">$\${Number(d.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td><span class="badge badge-accent">\${escapeHtml(d.payment_method || d.method || 'USDT')}</span></td>
          <td style="font-family:monospace; font-size:0.75rem; color:var(--muted); max-width:180px; overflow:hidden; text-overflow:ellipsis;">\${escapeHtml(d.tx_hash || d.reference || 'N/A')}</td>
          <td><span class="badge \${d.status === 'confirmed' ? 'badge-success' : 'badge-warning'}">\${d.status}</span></td>
          <td style="font-size:0.78rem; color:var(--muted);">\${new Date(d.created_at || Date.now()).toLocaleDateString()}</td>
          <td>
            \${d.status === 'pending' ? \`
              <div class="action-btn-group">
                <button class="btn btn-sm btn-primary" onclick="approveDeposit(\${d.id})">Approve</button>
                <button class="btn btn-sm btn-outline-danger" onclick="rejectDeposit(\${d.id})">Reject</button>
              </div>
            \` : '<span style="color:var(--muted); font-size:0.8rem;">Settled</span>'}
          </td>
        </tr>
      \`).join('');

      if (window.initIcons) initIcons(tbody);
    }

    function renderWithdrawals(withs) {
      const tbody = document.getElementById('withdrawals-table-body');
      if (!tbody) return;

      if (!withs || withs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--muted);">No withdrawal requests.</td></tr>';
        return;
      }

      tbody.innerHTML = withs.map(w => \`
        <tr>
          <td style="font-family:monospace; font-size:0.8rem;">#\${w.id}</td>
          <td><strong style="color:#fff;">\${escapeHtml(w.user_name || w.user_id || 'Investor')}</strong></td>
          <td style="font-weight:700; color:var(--danger); font-family:monospace;">$\${Number(w.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="font-size:0.85rem;"><span class="badge badge-accent">\${escapeHtml(w.method || 'Wire / USDT')}</span></td>
          <td><span class="badge \${w.lock_state && w.lock_state.includes('Locked') ? 'badge-warning' : 'badge-success'}">\${escapeHtml(w.lock_state || 'Unlocked')}</span></td>
          <td><span class="badge \${w.status === 'paid' ? 'badge-success' : 'badge-warning'}">\${w.status}</span></td>
          <td style="font-size:0.78rem; color:var(--muted);">\${new Date(w.created_at || Date.now()).toLocaleDateString()}</td>
          <td>
            \${w.status === 'pending' ? \`
              <div class="action-btn-group">
                <button class="btn btn-sm btn-primary" onclick="approveWithdrawal(\${w.id})">Pay</button>
                <button class="btn btn-sm btn-outline-danger" onclick="rejectWithdrawal(\${w.id})">Reject</button>
              </div>
            \` : '<span style="color:var(--muted); font-size:0.8rem;">Completed</span>'}
          </td>
        </tr>
      \`).join('');

      if (window.initIcons) initIcons(tbody);
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // Modal Triggers
    function openAdjustBalance(userId, name, email, currentBal) {
      document.getElementById('adj-user-id').value = userId;
      document.getElementById('adj-user-name').textContent = name;
      document.getElementById('adj-user-email').textContent = email;
      document.getElementById('adj-user-current-bal').textContent = '$' + Number(currentBal).toLocaleString('en-US', { minimumFractionDigits: 2 });
      document.getElementById('adj-amount').value = '';
      document.getElementById('adj-reason').value = '';
      openModal('modal-adjust-balance');
    }

    function openManipulateInvest(userId, name) {
      document.getElementById('manip-user-id').value = userId;
      document.getElementById('manip-user-name').textContent = name;
      openModal('modal-manipulate-invest');
    }

    document.getElementById('btn-open-register-user')?.addEventListener('click', () => {
      openModal('modal-register-user');
    });

    // Handle Adjust Balance Form
    document.getElementById('form-adjust-balance')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userId = document.getElementById('adj-user-id').value;
      const type = document.getElementById('adj-action-type').value;
      const amount = parseFloat(document.getElementById('adj-amount').value);
      const reason = document.getElementById('adj-reason').value.trim();

      const btn = document.getElementById('btn-submit-adjust');
      btn.disabled = true;
      btn.textContent = 'Processing...';

      try {
        const res = await fetch(\`/api/admin/users/\${userId}/balance\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, amount, reason })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Balance adjustment failed');

        showToast(\`Balance updated successfully! New Balance: $\${Number(data.data.newBalance).toFixed(2)}\`, 'success');
        closeModal('modal-adjust-balance');
        await loadData();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Execute Adjustment';
      }
    });

    // Handle Provision Investor Form
    document.getElementById('form-register-user')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const full_name = document.getElementById('reg-full-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const password = document.getElementById('reg-password').value;
      const plan_id = document.getElementById('reg-plan-id').value;

      const btn = document.getElementById('btn-submit-register');
      btn.disabled = true;
      btn.textContent = 'Provisioning & Sending Email...';

      try {
        const res = await fetch('/api/admin/users/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full_name, email, password, plan_id: plan_id ? parseInt(plan_id) : null })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Provisioning failed');

        showToast('Investor registered, credentials dispatched via Nodemailer!', 'success');
        closeModal('modal-register-user');
        await loadData();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Provision & Dispatch Email';
      }
    });

    // Profit Engine Execution
    document.getElementById('btn-run-profit-engine')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-run-profit-engine');
      btn.disabled = true;
      btn.innerHTML = '<i data-lucide="refresh-cw" class="spin"></i> Computing Bi-Daily Yields...';

      try {
        const res = await fetch('/api/admin/trigger-profit-engine', { method: 'POST' });
        const data = await res.json();
        showToast(\`Bi-daily cycle completed! Processed \${data.result?.processed ?? 0} investment(s).\`, 'success');
        await loadData();
      } catch (err) {
        showToast('Cycle trigger error: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="zap"></i> <span>Trigger 48hr Profit Engine</span>';
        if (window.initIcons) initIcons(btn);
      }
    });

    // Refresh Data button
    document.getElementById('btn-refresh-data')?.addEventListener('click', async () => {
      await loadData();
      showToast('Live metrics refreshed.', 'info');
    });

    // Search filter for investors
    document.getElementById('user-search-input')?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const filtered = currentUsers.filter(u => 
        (u.full_name && u.full_name.toLowerCase().includes(q)) || 
        (u.email && u.email.toLowerCase().includes(q))
      );
      renderUsers(filtered);
    });

    // Check hash for direct tab navigation
    window.addEventListener('DOMContentLoaded', () => {
      loadData();
      const hash = window.location.hash.replace('#', '');
      if (hash && ['overview', 'investors', 'deposits', 'withdrawals', 'settings'].includes(hash)) {
        switchTab(hash);
      }
    });
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, '../../admin.html'), adminHtmlContent, 'utf8');
fs.writeFileSync(path.join(__dirname, '../../public/admin.html'), adminHtmlContent, 'utf8');
console.log('Master admin.html created at root and public/. Total size:', adminHtmlContent.length, 'bytes');
