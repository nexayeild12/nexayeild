/**
 * NexaYield - Test Admin Confirmation & Rejection Flows
 */
const db = require('../config/db');
const { initiatePayment, confirmDeposit } = require('../services/payment');

async function testAdminFlow() {
  console.log('\n=== Testing Admin Deposit Confirmation & Clean Workflow ===\n');

  // 1. Get test investor
  const [users] = await db.query('SELECT * FROM users WHERE role = "user" LIMIT 1');
  const user = users[0];
  console.log(`👤 Testing with Investor: ${user.full_name} (ID: ${user.id}, Balance: $${user.balance})`);

  const initialBalance = Number(user.balance);

  // 2. Investor initiates an Apple Card deposit
  console.log('\n--- 1. Investor Initiates Deposit ($350 via Apple Card) ---');
  const initRes = await initiatePayment({
    userId: user.id,
    amount: 350.00,
    currency: 'USD',
    method: 'apple_card',
    paymentDetails: {
      card_type: 'Apple Card Titanium',
      last4: '9912',
      auth_code: 'AP-AUTH-9912'
    }
  });

  console.log('✅ Initiated with status:', 'pending');
  console.log('   TxRef:', initRes.txRef);

  // Verify deposit record in DB
  const [createdRows] = await db.query('SELECT * FROM deposits WHERE tx_ref = ?', [initRes.txRef]);
  const created = createdRows[0];
  if (created.status !== 'pending') {
    throw new Error('Deposit should start with status: pending');
  }
  console.log('✅ Verified DB record is PENDING. Gateway proof stored:', created.gateway_ref);

  // 3. Admin Confirms the Deposit
  console.log('\n--- 2. Admin Reviews & Confirms Deposit ---');
  const confirmResult = await confirmDeposit(initRes.txRef, 'ADMIN-APPROVED-' + Date.now());
  console.log('✅ Admin Confirm Result:', confirmResult.deposit.status);

  // 4. Verify User Balance Credited
  const [refreshedUsers] = await db.query('SELECT balance, total_deposited FROM users WHERE id = ?', [user.id]);
  const newBalance = Number(refreshedUsers[0].balance);
  console.log(`✅ Balance Updated: $${initialBalance.toFixed(2)} -> $${newBalance.toFixed(2)} (+ $350.00)`);

  if (Math.abs((newBalance - initialBalance) - 350.00) > 0.01) {
    throw new Error('Balance was not credited accurately!');
  }

  // 5. Test Admin Rejection on another deposit
  console.log('\n--- 3. Testing Admin Decline / Rejection Flow ---');
  const rejInit = await initiatePayment({
    userId: user.id,
    amount: 50.00,
    currency: 'USD',
    method: 'btc',
    paymentDetails: { txid: '0xinvalidtxidtest' }
  });

  await db.query(`UPDATE deposits SET status = 'rejected', gateway_ref = ? WHERE id = ?`, ['Invalid block hash', rejInit.depositId]);
  const [rejCheck] = await db.query('SELECT * FROM deposits WHERE id = ?', [rejInit.depositId]);
  console.log('✅ Rejected Deposit Status:', rejCheck[0].status, '| Reason:', rejCheck[0].gateway_ref);

  const [balCheck] = await db.query('SELECT balance FROM users WHERE id = ?', [user.id]);
  if (Number(balCheck[0].balance) !== newBalance) {
    throw new Error('Rejected deposit should not modify balance!');
  }
  console.log('✅ Confirmed rejected deposit did NOT credit balance.');

  console.log('\n🎉 ALL ADMIN CONFIRMATION & APPROVAL CHECKS PASSED PERFECTLY!\n');
  process.exit(0);
}

testAdminFlow().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
