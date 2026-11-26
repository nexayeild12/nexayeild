/**
 * NexaYield - Feature Tests: Balance Add/Deduct + Withdrawal Lock
 * Pattern mirrors test-api.js which works correctly.
 */
const http = require('http');

async function runFeatureTests() {
  console.log('[Feature Test Suite] Starting...');

  const { app } = require('../index');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  const PORT = server.address().port;
  console.log(`[Feature Test] Port: ${PORT}`);

  let passed = 0;
  let failed = 0;

  function request(path, method = 'GET', body = null, token = null) {
    return new Promise((resolve, reject) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = 'Bearer ' + token;
      const bodyStr = body ? JSON.stringify(body) : null;
      if (bodyStr) headers['Content-Length'] = Buffer.byteLength(bodyStr);

      const req = http.request({
        hostname: '127.0.0.1',
        port: PORT,
        path,
        method,
        headers
      }, res => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
          catch (e) { resolve({ status: res.statusCode, body: data }); }
        });
      });
      req.on('error', reject);
      if (bodyStr) req.write(bodyStr);
      req.end();
    });
  }

  function check(label, condition, detail = '') {
    if (condition) {
      console.log(`✅ ${label}${detail ? ': ' + detail : ''}`);
      passed++;
    } else {
      console.log(`❌ ${label}${detail ? ': ' + detail : ''}`);
      failed++;
    }
  }

  // ── 1. Admin Login ──
  const adminRes = await request('/api/auth/login', 'POST', { email: 'admin@nexayield.com', password: 'Admin123!' });
  const adminToken = adminRes.body.data?.accessToken;
  const adminId    = adminRes.body.data?.user?.id;
  check('Admin login', adminRes.status === 200 && !!adminToken, adminRes.body.data?.user?.email);

  // ── 2. Investor Login ──
  const userRes  = await request('/api/auth/login', 'POST', { email: 'investor@nexayield.com', password: 'Investor123!' });
  const userToken   = userRes.body.data?.accessToken;
  const investorId  = userRes.body.data?.user?.id;
  check('Investor login', userRes.status === 200 && !!userToken, `id=${investorId} ${userRes.body.data?.user?.email}`);

  // ── 3. Admin Add Balance ──
  const addRes = await request(`/api/admin/users/${investorId}/balance`, 'POST',
    { action: 'add', amount: 500, note: 'Test bonus credit' }, adminToken);
  check('Admin add $500 balance', addRes.status === 200,
    `Prev: $${addRes.body.data?.previous_balance?.toFixed(2)} → New: $${addRes.body.data?.new_balance?.toFixed(2)}`);

  // ── 4. Admin Deduct Balance ──
  const dedRes = await request(`/api/admin/users/${investorId}/balance`, 'POST',
    { action: 'deduct', amount: 100, note: 'Test deduction' }, adminToken);
  check('Admin deduct $100 balance', dedRes.status === 200,
    `Prev: $${dedRes.body.data?.previous_balance?.toFixed(2)} → New: $${dedRes.body.data?.new_balance?.toFixed(2)}`);

  // ── 5. Overdraft Protection ──
  const overRes = await request(`/api/admin/users/${investorId}/balance`, 'POST',
    { action: 'deduct', amount: 9999999 }, adminToken);
  check('Admin overdraft blocked (400)', overRes.status === 400, overRes.body.message?.substring(0, 70));

  // ── 6. Withdrawal Status Check ──
  const statusRes = await request('/api/withdrawals/status', 'GET', null, userToken);
  check('Withdrawal status endpoint (200)', statusRes.status === 200,
    `locked=${statusRes.body.data?.locked}, investments=${statusRes.body.data?.active_investments || 0}`);
  const isLocked = statusRes.body.data?.locked;

  // ── 7. Lock Enforcement ──
  const withRes = await request('/api/withdrawals', 'POST',
    { amount: 20, method: 'bank_transfer', account_detail: { bank_name: 'GTB', account_number: '1234567890', account_name: 'Test User' } },
    userToken);
  if (isLocked) {
    check('Withdrawal blocked while plan active (403)', withRes.status === 403, withRes.body.message?.substring(0, 70));
  } else {
    check('Withdrawal allowed (no active plan)', withRes.status === 201 || withRes.status === 400, withRes.body.message);
  }

  // ── 8. Admin Unlock Withdrawal ──
  const unlockRes = await request(`/api/admin/users/${investorId}/unlock-withdrawal`, 'POST', {}, adminToken);
  check('Admin unlock withdrawal (200)', unlockRes.status === 200, unlockRes.body.message);

  // ── 9. Status After Unlock ──
  const status2Res = await request('/api/withdrawals/status', 'GET', null, userToken);
  check('Withdrawal unlocked after admin action', status2Res.status === 200 && !status2Res.body.data?.locked,
    `locked=${status2Res.body.data?.locked}`);

  // ── 10. Withdrawal Succeeds After Unlock ──
  const with2Res = await request('/api/withdrawals', 'POST',
    { amount: 20, method: 'bank_transfer', account_detail: { bank_name: 'GTB', account_number: '1234567890', account_name: 'Test User' } },
    userToken);
  check('Withdrawal succeeds post-unlock (201)', with2Res.status === 201, with2Res.body.message);

  // ── Summary ──
  console.log(`\n${'─'.repeat(50)}`);
  if (failed === 0) {
    console.log(`🎉 ALL ${passed} FEATURE TESTS PASSED!`);
  } else {
    console.log(`Results: ${passed} passed, ${failed} FAILED`);
  }

  server.close(() => process.exit(failed > 0 ? 1 : 0));
}

runFeatureTests().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
