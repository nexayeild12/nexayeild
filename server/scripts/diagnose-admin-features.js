// Built-in fetch in Node 18+
const jwt = require('jsonwebtoken');

// Generate an admin token directly using the JWT secret in env or fallback
const secret = process.env.JWT_ACCESS_SECRET || 'nexayield_jwt_super_secure_access_secret_key_2026_institutional_grade_entropy';
const token = jwt.sign({ id: 1, email: 'admin@nexayield.com', role: 'admin' }, secret, { expiresIn: '1h' });

const BASE = 'http://127.0.0.1:5000';
const headers = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${token}`
};

async function testAll() {
  console.log('--- Testing Admin Endpoints ---');

  // 1. GET /api/admin/stats
  try {
    const res = await fetch(`${BASE}/api/admin/stats`, { headers });
    console.log('1. /api/admin/stats:', res.status, await res.text());
  } catch (e) { console.error('1. stats failed:', e.message); }

  // 2. GET /api/admin/users
  let firstUserId = null;
  try {
    const res = await fetch(`${BASE}/api/admin/users`, { headers });
    const text = await res.text();
    console.log('2. /api/admin/users:', res.status, text.slice(0, 100));
    const json = JSON.parse(text);
    if (json.data?.users?.length > 0) firstUserId = json.data.users[0].id;
  } catch (e) { console.error('2. users failed:', e.message); }

  // 3. POST /api/admin/users/:id/balance (action: 'add')
  if (firstUserId) {
    try {
      const res = await fetch(`${BASE}/api/admin/users/${firstUserId}/balance`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'add', amount: 50, note: 'Diagnostic test' })
      });
      console.log('3. POST /api/admin/users/:id/balance (add):', res.status, await res.text());
    } catch (e) { console.error('3. balance add failed:', e.message); }
  }

  // 4. POST /api/admin/users/:id/balance (action: 'deduct')
  if (firstUserId) {
    try {
      const res = await fetch(`${BASE}/api/admin/users/${firstUserId}/balance`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'deduct', amount: 50, note: 'Diagnostic test' })
      });
      console.log('4. POST /api/admin/users/:id/balance (deduct):', res.status, await res.text());
    } catch (e) { console.error('4. balance deduct failed:', e.message); }
  }

  // 5. POST /api/admin/users/:id/unlock-withdrawal
  if (firstUserId) {
    try {
      const res = await fetch(`${BASE}/api/admin/users/${firstUserId}/unlock-withdrawal`, {
        method: 'POST',
        headers
      });
      console.log('5. POST /api/admin/users/:id/unlock-withdrawal:', res.status, await res.text());
    } catch (e) { console.error('5. unlock failed:', e.message); }
  }

  // 6. POST /api/admin/trigger-profit-engine
  try {
    const res = await fetch(`${BASE}/api/admin/trigger-profit-engine`, {
      method: 'POST',
      headers
    });
    console.log('6. POST /api/admin/trigger-profit-engine:', res.status, await res.text());
  } catch (e) { console.error('6. profit engine failed:', e.message); }

  // 7. GET /api/admin/deposits
  try {
    const res = await fetch(`${BASE}/api/admin/deposits`, { headers });
    console.log('7. GET /api/admin/deposits:', res.status, (await res.text()).slice(0, 100));
  } catch (e) { console.error('7. deposits failed:', e.message); }

  // 8. GET /api/admin/withdrawals
  try {
    const res = await fetch(`${BASE}/api/admin/withdrawals`, { headers });
    console.log('8. GET /api/admin/withdrawals:', res.status, (await res.text()).slice(0, 100));
  } catch (e) { console.error('8. withdrawals failed:', e.message); }

  // 9. Check static pages
  for (const page of ['/admin', '/admin.html', '/admin/users', '/admin/users.html', '/admin/deposits', '/admin/deposits.html', '/admin/withdrawals', '/admin/withdrawals.html', '/admin/settings', '/admin/settings.html']) {
    try {
      const res = await fetch(`${BASE}${page}`);
      console.log(`Page ${page}:`, res.status, res.headers.get('content-type'));
    } catch (e) { console.error(`Page ${page} failed:`, e.message); }
  }
}

testAll().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
