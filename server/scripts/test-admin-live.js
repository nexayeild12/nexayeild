// Test with real login
const BASE = 'http://127.0.0.1:5000';

async function testWithLogin() {
  console.log('1. Logging in as admin...');
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@nexayield.com', password: 'AdminSecurePassword2026!' })
  });
  console.log('Login status:', loginRes.status);
  const loginData = await loginRes.json();
  const token = loginData.data?.accessToken;
  console.log('Got token:', !!token);

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 2. Fetch stats
  const statsRes = await fetch(`${BASE}/api/admin/stats`, { headers });
  console.log('Stats status:', statsRes.status, await statsRes.json());

  // 3. Fetch users
  const usersRes = await fetch(`${BASE}/api/admin/users`, { headers });
  const usersData = await usersRes.json();
  const users = usersData.data?.users || [];
  console.log('Users count:', users.length);

  // 4. Test Add Balance
  const targetUser = users.find(u => u.role !== 'admin') || users[0];
  console.log('Target user for balance:', targetUser.id, targetUser.full_name, 'Balance:', targetUser.balance);

  const addRes = await fetch(`${BASE}/api/admin/users/${targetUser.id}/balance`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'add', amount: 100, note: 'Admin test' })
  });
  console.log('Add balance status:', addRes.status, await addRes.json());

  // 5. Test Deduct Balance
  const deductRes = await fetch(`${BASE}/api/admin/users/${targetUser.id}/balance`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'deduct', amount: 50, note: 'Admin test deduct' })
  });
  console.log('Deduct balance status:', deductRes.status, await deductRes.json());

  // 6. Test Unlock Withdrawal
  const unlockRes = await fetch(`${BASE}/api/admin/users/${targetUser.id}/unlock-withdrawal`, {
    method: 'POST',
    headers
  });
  console.log('Unlock withdrawal status:', unlockRes.status, await unlockRes.json());

  // 7. Test Provision / Create User
  const newEmail = `test_inv_${Date.now()}@nexayield.com`;
  const createRes = await fetch(`${BASE}/api/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      full_name: 'Test Investor',
      email: newEmail,
      password: 'TempPassword123!',
      plan_id: 1,
      balance: 200
    })
  });
  console.log('Create user status:', createRes.status, await createRes.json());
}

testWithLogin().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
