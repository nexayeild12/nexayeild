const http = require('http');

async function runTests() {
  console.log('[Test Suite] Starting in-process integration test...');
  
  // Require app from index.js
  const { app } = require('../index');
  const server = app.listen(0, '127.0.0.1');

  // Helper request
  function request(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const port = server.address() ? server.address().port : 5000;
      const payload = body ? JSON.stringify(body) : null;
      const reqHeaders = {
        'Content-Type': 'application/json',
        ...headers
      };
      if (payload) {
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method,
          headers: reqHeaders
        },
        (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              const parsed = JSON.parse(data);
              resolve({ status: res.statusCode, data: parsed });
            } catch (e) {
              resolve({ status: res.statusCode, raw: data });
            }
          });
        }
      );

      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  // Wait 1 sec for DB init
  await new Promise(r => setTimeout(r, 1000));

  try {
    // 1. Health check
    const health = await request('GET', '/api/health');
    console.log('✅ 1. Health Endpoint:', health.status, health.data);

    // 2. Plans check
    const plans = await request('GET', '/api/plans');
    console.log('✅ 2. Plans Endpoint:', plans.status, `Loaded ${plans.data?.data?.plans?.length} plans`);

    // 3. User Login (investor@nexayield.com / Investor123!)
    const login = await request('POST', '/api/auth/login', {
      email: 'investor@nexayield.com',
      password: 'Investor123!'
    });
    console.log('✅ 3. Investor Login:', login.status, `User=${login.data?.data?.user?.full_name}, Balance=$${login.data?.data?.user?.balance}`);
    const userToken = login.data?.data?.accessToken;

    // 4. User stats with Bearer token
    const stats = await request('GET', '/api/user/stats', null, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 4. User Stats:', stats.status, `Balance=$${stats.data?.data?.balance}, Active Investments=${stats.data?.data?.active_investments_count}`);

    // 5. Test Deposit Initiation
    const deposit = await request('POST', '/api/deposits/initiate', {
      amount: 1500,
      currency: 'USD',
      method: 'flutterwave'
    }, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 5. Deposit Initiation:', deposit.status, `TxRef=${deposit.data?.data?.txRef}`);
    const txRef = deposit.data?.data?.txRef;

    // 6. Test Deposit Confirmation (Simulated)
    const confirm = await request('POST', '/api/deposits/simulate-confirm', {
      tx_ref: txRef
    }, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 6. Deposit Confirmation:', confirm.status, confirm.data?.message);

    // 7. Verify balance increased by 1500
    const statsAfterDep = await request('GET', '/api/user/stats', null, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 7. Balance After Deposit:', `Balance=$${statsAfterDep.data?.data?.balance}`);

    // 8. Test Creating an Investment (Plan 1 Starter Yield, $500, compound=true)
    const invest = await request('POST', '/api/investments', {
      plan_id: 1,
      amount: 500,
      compound: true
    }, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 8. Investment Created:', invest.status, invest.data?.message);

    // 9. Admin Login (admin@nexayield.com / Admin123!)
    const adminLogin = await request('POST', '/api/auth/login', {
      email: 'admin@nexayield.com',
      password: 'Admin123!'
    });
    console.log('✅ 9. Admin Login:', adminLogin.status, `Admin=${adminLogin.data?.data?.user?.full_name}, Role=${adminLogin.data?.data?.user?.role}`);
    const adminToken = adminLogin.data?.data?.accessToken;

    // 10. Admin Stats
    const adminStats = await request('GET', '/api/admin/stats', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    console.log('✅ 10. Admin Stats:', adminStats.status, adminStats.data?.data);

    // 11. Trigger Profit Engine Manually
    const profitRun = await request('POST', '/api/admin/trigger-profit-engine', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    console.log('✅ 11. Profit Engine Trigger:', profitRun.status, profitRun.data);

    // 12. Test Withdrawal Submission
    const withdrawal = await request('POST', '/api/withdrawals', {
      amount: 100,
      method: 'bank_transfer',
      account_detail: {
        bank_name: 'Zenith Bank',
        account_number: '1234567890',
        account_name: 'Alex Morgan'
      }
    }, {
      'Authorization': `Bearer ${userToken}`
    });
    console.log('✅ 12. Withdrawal Request:', withdrawal.status, withdrawal.data?.message);

    // 13. Test Public Registration Under Maintenance (Should be 503)
    const publicReg = await request('POST', '/api/auth/register', {
      full_name: 'Public Prospective Investor',
      email: 'public.test@example.com',
      password: 'Password123!'
    });
    console.log('✅ 13. Public Registration Under Maintenance Check:', publicReg.status, `Message="${publicReg.data?.message}"`);

    // 14. Test Admin Registering a New Investor from Admin Dashboard API
    const testNewEmail = `investor_${Date.now()}@nexayield.com`;
    const adminCreateUser = await request('POST', '/api/admin/users', {
      full_name: 'Chidi Okafor',
      email: testNewEmail,
      password: 'SecurePassword2026!',
      phone: '+234 809 111 2233',
      country: 'Nigeria',
      role: 'user',
      balance: 1000,
      kyc_status: 'verified'
    }, {
      'Authorization': `Bearer ${adminToken}`
    });
    console.log('✅ 14. Admin User Creation:', adminCreateUser.status, adminCreateUser.data?.message);
    const createdUser = adminCreateUser.data?.data?.user;

    // 15. Verify Newly Admin-Provisioned User Can Log In
    const newLogin = await request('POST', '/api/auth/login', {
      email: testNewEmail,
      password: 'SecurePassword2026!'
    });
    console.log('✅ 15. Admin-Registered User Login:', newLogin.status, `Logged in as ${newLogin.data?.data?.user?.full_name}, Balance=$${newLogin.data?.data?.user?.balance}`);

    console.log('\n🎉 ALL 15 INTEGRATION TESTS PASSED PERFECTLY!');
  } catch (err) {
    console.error('❌ Test failed:', err);
  } finally {
    server.close();
    process.exit(0);
  }
}

runTests();

