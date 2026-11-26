/**
 * NexaYield - Admin HTML/JS Structural Audit
 * Verifies all JS-referenced element IDs exist in their HTML pages
 */
const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '../..');

function checkIds(htmlFile, ids, label) {
  const html = fs.readFileSync(path.join(base, htmlFile), 'utf8');
  const missing = ids.filter(id => !html.includes(`id="${id}"`) && !html.includes(`id='${id}'`));
  if (missing.length === 0) {
    console.log(`  ✅ ${label}: All ${ids.length} required IDs present`);
  } else {
    console.log(`  ❌ ${label}: MISSING IDs: ${missing.join(', ')}`);
  }
  return missing;
}

console.log('\n=== NexaYield Admin Structure Audit ===\n');

// --- users.html ---
checkIds('public/admin/users.html', [
  'admin-users-tbody', 'admin-user-search',
  'adjust-balance-modal', 'adjust-balance-form', 'adjust-user-id',
  'adjust-user-name', 'adjust-current-balance', 'adjust-amount',
  'adjust-note', 'adjust-action',
  'adj-btn-add', 'adj-btn-deduct', 'adj-action-icon',
  'adj-submit-label', 'adj-preview', 'adj-preview-balance', 'btn-submit-adjust',
  'create-user-modal', 'create-user-form', 'btn-open-create-user-modal',
  'create-plan-id', 'create-balance', 'create-country', 'create-password',
  'create-full-name', 'create-email', 'create-phone', 'create-role', 'create-kyc',
  'create-referral-code', 'btn-generate-password', 'btn-submit-create-user',
  'manipulate-user-modal', 'manipulate-user-form', 'manipulate-user-id',
  'manipulate-user-sub', 'manipulate-full-name', 'manipulate-email',
  'manipulate-phone', 'manipulate-country', 'manipulate-role', 'manipulate-kyc',
  'manipulate-status', 'manipulate-password', 'manipulate-balance',
  'manipulate-total-deposited', 'manipulate-total-withdrawn', 'manipulate-total-earned',
  'btn-delete-user', 'btn-unlock-withdrawal', 'btn-quick-inject-profit',
  'btn-quick-inject-1k', 'btn-quick-reset-zero', 'btn-save-manipulate'
], 'users.html');

// --- deposits.html ---
checkIds('public/admin/deposits.html', [
  'admin-deposits-tbody', 'btn-open-manual-deposit-modal',
  'manual-deposit-modal', 'manual-deposit-form',
  'manual-dep-user-select', 'manual-dep-amount', 'manual-dep-method',
  'manual-dep-status', 'manual-dep-note', 'btn-submit-manual-dep'
], 'deposits.html');

// --- withdrawals.html ---
checkIds('public/admin/withdrawals.html', [
  'admin-withdrawals-tbody', 'btn-open-manual-withdrawal-modal',
  'manual-withdrawal-modal', 'manual-withdrawal-form',
  'manual-with-user-select', 'manual-with-amount', 'manual-with-method',
  'manual-with-status', 'manual-with-account', 'manual-with-note',
  'btn-submit-manual-with',
  'process-withdrawal-modal', 'process-withdrawal-form',
  'process-with-id', 'process-with-user', 'process-with-amount',
  'process-with-detail', 'process-note-input', 'process-status-select'
], 'withdrawals.html');

// --- index.html (overview) ---
checkIds('public/admin/index.html', [
  'adm-total-users', 'adm-total-deposited', 'adm-total-withdrawn',
  'adm-invest-volume', 'adm-pending-with', 'adm-pending-dep',
  'btn-run-profit-engine'
], 'index.html (overview)');

// --- Check API endpoints referenced in JS ---
console.log('\n=== API Endpoint Cross-Reference ===\n');
const usersJs  = fs.readFileSync(path.join(base, 'public/js/admin/users.js'), 'utf8');
const appJs    = fs.readFileSync(path.join(base, 'public/js/admin/approvals.js'), 'utf8');
const ovJs     = fs.readFileSync(path.join(base, 'public/js/admin/overview.js'), 'utf8');
const indexJs  = fs.readFileSync(path.join(base, 'server/index.js'), 'utf8');

const endpoints = [
  ['/api/admin/stats',                'GET',   ovJs],
  ['/api/admin/trigger-profit-engine','POST',  ovJs],
  ['/api/admin/users',                'GET',   usersJs],
  ['/api/admin/users',                'POST',  usersJs],
  ['/api/admin/users/',               'PATCH', usersJs],
  ['/api/admin/users/',               'DELETE',usersJs],
  ['/api/admin/users/',               '/balance', usersJs],
  ['/api/admin/users/',               '/unlock-withdrawal', usersJs],
  ['/api/admin/deposits',             'GET',   appJs],
  ['/api/admin/deposits/',            '/confirm', appJs],
  ['/api/admin/deposits/manual',      'POST',  appJs],
  ['/api/admin/deposits/',            'DELETE',appJs],
  ['/api/admin/withdrawals',          'GET',   appJs],
  ['/api/admin/withdrawals/',         '/process', appJs],
  ['/api/admin/withdrawals/manual',   'POST',  appJs],
  ['/api/admin/withdrawals/',         'DELETE',appJs],
];

endpoints.forEach(([ep, method, jsContent]) => {
  const found = jsContent.includes(ep);
  console.log(`  ${found ? '✅' : '❌'} ${method} ${ep}`);
});

// Check server routes
console.log('\n=== Server Route Registrations ===\n');
const routeChecks = [
  '/api/admin/stats',
  '/api/admin/users',
  '/api/admin/deposits',
  '/api/admin/withdrawals',
  '/api/admin/trigger-profit-engine'
];
routeChecks.forEach(r => {
  console.log(`  ${indexJs.includes(r) ? '✅' : '❌'} ${r}`);
});

console.log('\n=== Audit Complete ===\n');
