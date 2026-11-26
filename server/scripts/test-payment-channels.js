/**
 * NexaYield - Automated Test for Payment Channels:
 * 1. Apple Card / Apple Pay
 * 2. Bitcoin (BTC) Native
 * 3. Crypto (USDT TRC20/ERC20)
 * 4. Connect Card (Credit/Debit with 3DS)
 */
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('../config/db');
const env = require('../config/env');
const { initiatePayment, confirmDeposit } = require('../services/payment');

async function run() {
  console.log('\n=== Testing NexaYield Institutional Payment Channels ===\n');

  // Ensure DB ready
  await db.query('SELECT 1');

  // 1. Get test investor user
  const [users] = await db.query('SELECT * FROM users WHERE role = "user" LIMIT 1');
  if (!users || users.length === 0) {
    throw new Error('No user found');
  }
  const user = users[0];
  console.log(`👤 Testing with Investor: ${user.full_name} (ID: ${user.id}, Balance: $${user.balance})`);

  const initialBalance = Number(user.balance);

  // Test 1: Apple Card / Apple Pay
  console.log('\n--- 1. Testing Apple Card / Apple Pay Deposit ---');
  const appleRes = await initiatePayment({
    userId: user.id,
    amount: 250.00,
    currency: 'USD',
    method: 'apple_card',
    paymentDetails: { card_type: 'Apple Card Titanium' }
  });
  console.log('✅ Apple Card Initiated:', appleRes.txRef, 'Method:', appleRes.method);
  if (!appleRes.txRef.startsWith('DEP-') || appleRes.method !== 'apple_card') {
    throw new Error('Apple card initiation mismatch');
  }
  const appleConfirm = await confirmDeposit(appleRes.txRef, 'AP-TOKEN-TEST-' + Date.now());
  console.log('✅ Apple Card Confirmed & Settled:', appleConfirm.deposit.status);

  // Test 2: Bitcoin (BTC)
  console.log('\n--- 2. Testing Bitcoin (BTC) Native Deposit ---');
  const btcRes = await initiatePayment({
    userId: user.id,
    amount: 1000.00,
    currency: 'USD',
    method: 'btc'
  });
  console.log('✅ BTC Deposit Initiated:', btcRes.txRef, 'Network:', btcRes.meta?.network);
  console.log('   BTC Address:', btcRes.meta?.address, 'Est BTC:', btcRes.meta?.btcAmount);
  if (!btcRes.meta?.address || !btcRes.meta?.btcAmount) {
    throw new Error('BTC metadata missing');
  }
  const btcConfirm = await confirmDeposit(btcRes.txRef, '0x7c34b12dfa891e4d02btcTxHash');
  console.log('✅ Bitcoin On-Chain Confirmed & Settled:', btcConfirm.deposit.status);

  // Test 3: Crypto (USDT / ETH)
  console.log('\n--- 3. Testing Crypto (USDT) Deposit ---');
  const cryptoRes = await initiatePayment({
    userId: user.id,
    amount: 500.00,
    currency: 'USD',
    method: 'crypto'
  });
  console.log('✅ Crypto Deposit Initiated:', cryptoRes.txRef, 'TRC20:', cryptoRes.meta?.usdt_trc20);
  const cryptoConfirm = await confirmDeposit(cryptoRes.txRef, '0xusdtTrc20HashConfirmed');
  console.log('✅ Crypto Confirmed & Settled:', cryptoConfirm.deposit.status);

  // Test 4: Connect Card
  console.log('\n--- 4. Testing Connect Card (3DS 2.0) Deposit ---');
  const cardRes = await initiatePayment({
    userId: user.id,
    amount: 750.00,
    currency: 'USD',
    method: 'connect_card',
    paymentDetails: { brand: 'VISA', last4: '4242' }
  });
  console.log('✅ Connect Card Deposit Initiated:', cardRes.txRef, 'Processor:', cardRes.meta?.processor);
  const cardConfirm = await confirmDeposit(cardRes.txRef, '3DS-VISA-AUTH-' + Date.now());
  console.log('✅ Connect Card 3D-Secure Confirmed & Settled:', cardConfirm.deposit.status);

  // Verification: Check updated user balance
  const [refreshed] = await db.query('SELECT balance, total_deposited FROM users WHERE id = ?', [user.id]);
  const newBalance = Number(refreshed[0].balance);
  const expectedGain = 250 + 1000 + 500 + 750; // $2500 total added
  console.log(`\n💰 Final Balance Check: Initial=$${initialBalance.toFixed(2)}, Final=$${newBalance.toFixed(2)}, Expected Gain=+$${expectedGain.toFixed(2)}`);

  if (Math.abs((newBalance - initialBalance) - expectedGain) > 0.01) {
    throw new Error('Balance mismatch after deposits');
  }

  console.log('🎉 ALL 4 PAYMENT CHANNELS FULLY OPERATIONAL AND VERIFIED!\n');
  process.exit(0);
}

run().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
