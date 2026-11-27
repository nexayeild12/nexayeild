const crypto = require('crypto');
const env = require('../config/env');
const db = require('../config/db');
const { generateTxRef, toSqlDatetime } = require('../utils/format');
const { sendDepositConfirmedEmail } = require('./email');
const { creditReferralCommission } = require('./referral');

const initiatePayment = async ({ userId, amount, currency = 'USD', method = 'flutterwave', paymentDetails = {} }) => {
  const txRef = generateTxRef('DEP');

  let proof = null;
  if (paymentDetails.txid) {
    proof = `TXID: ${paymentDetails.txid}`;
  } else if (paymentDetails.auth_code) {
    proof = `Auth: ${paymentDetails.auth_code}`;
  } else if (paymentDetails.last4) {
    proof = `${paymentDetails.card_brand || paymentDetails.card_type || 'Card'} •••• ${paymentDetails.last4}`;
  } else if (paymentDetails.network) {
    proof = `Network: ${paymentDetails.network}`;
  }

  // Insert pending deposit record
  const [result] = await db.query(
    `INSERT INTO deposits (user_id, amount, currency, method, tx_ref, gateway_ref, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [userId, amount, currency, method, txRef, proof]
  );

  const depositId = result.insertId;

  // Channel details & checkout metadata
  let checkoutUrl = '';
  let meta = {};

  if (method === 'btc') {
    const btcRate = 95200; // USD per BTC reference institutional rate
    const btcAmount = (amount / btcRate).toFixed(8);
    const btcAddress = 'bc1q9v8rnw7zcx39m4k9l5p8q2e3r4t5y6u7i8o9p';
    meta = {
      network: 'Bitcoin Mainnet (SegWit)',
      address: btcAddress,
      btcAmount,
      rate: btcRate,
      confirmationsNeeded: 1
    };
    checkoutUrl = `${env.APP_URL}/deposit.html?channel=btc&tx_ref=${txRef}&amount=${amount}&btc_amount=${btcAmount}`;
  } else if (method === 'crypto') {
    meta = {
      usdt_trc20: 'TYDzsYUEpvnYmQk4zGP9sWWcTEd36dAtW6',
      usdt_erc20: '0x71C83647653896cfB038BCE37E550b73FE145789',
      eth: '0x71C83647653896cfB038BCE37E550b73FE145789'
    };
    checkoutUrl = `${env.APP_URL}/deposit.html?channel=crypto&tx_ref=${txRef}&amount=${amount}`;
  } else if (method === 'apple_card') {
    meta = {
      cardType: 'Apple Card / Apple Pay Titanium',
      merchantId: 'merchant.com.nexayield.institutional',
      cashbackEligible: '3%'
    };
    checkoutUrl = `${env.APP_URL}/deposit.html?channel=apple_card&tx_ref=${txRef}&amount=${amount}`;
  } else if (method === 'connect_card') {
    meta = {
      cardConnected: true,
      processor: 'NexaYield Global Card Clearing (Level 1 PCI-DSS)'
    };
    checkoutUrl = `${env.APP_URL}/deposit.html?channel=connect_card&tx_ref=${txRef}&amount=${amount}`;
  } else if (method === 'flutterwave' && env.FLUTTERWAVE_PUBLIC_KEY && !env.FLUTTERWAVE_PUBLIC_KEY.includes('DEMO')) {
    checkoutUrl = `https://checkout.flutterwave.com/v3/hosted/pay?tx_ref=${txRef}&amount=${amount}&currency=${currency}`;
  } else if (method === 'paystack' && env.PAYSTACK_SECRET_KEY && !env.PAYSTACK_SECRET_KEY.includes('demo')) {
    checkoutUrl = `https://checkout.paystack.com/pay/${txRef}`;
  } else {
    // Simulator gateway checkout URL hosted directly by the app
    checkoutUrl = `${env.APP_URL}/deposit.html?gateway_sim=true&tx_ref=${txRef}&amount=${amount}&method=${method}`;
  }

  return {
    depositId,
    txRef,
    amount,
    currency,
    method,
    checkoutUrl,
    meta
  };
};

const confirmDeposit = async (txRef, gatewayRef = null) => {
  // Query deposit
  const [deposits] = await db.query(
    'SELECT * FROM deposits WHERE tx_ref = ? LIMIT 1',
    [txRef]
  );

  if (!deposits || deposits.length === 0) {
    throw new Error('Deposit transaction not found');
  }

  const deposit = deposits[0];
  if (deposit.status === 'confirmed') {
    return { alreadyConfirmed: true, deposit };
  }

  const nowIso = toSqlDatetime();

  // Update deposit to confirmed
  await db.query(
    `UPDATE deposits 
     SET status = 'confirmed', gateway_ref = ?, confirmed_at = ? 
     WHERE id = ?`,
    [gatewayRef || txRef, nowIso, deposit.id]
  );

  deposit.status = 'confirmed';
  deposit.gateway_ref = gatewayRef || txRef;
  deposit.confirmed_at = nowIso;

  // Credit user balance and total_deposited
  await db.query(
    `UPDATE users 
     SET balance = balance + ?, total_deposited = total_deposited + ? 
     WHERE id = ?`,
    [deposit.amount, deposit.amount, deposit.user_id]
  );

  // In-app notification
  await db.query(
    `INSERT INTO notifications (user_id, type, title, body)
     VALUES (?, 'deposit_confirmed', ?, ?)`,
    [
      deposit.user_id,
      'Deposit Successful',
      `Your deposit of $${Number(deposit.amount).toFixed(2)} via ${deposit.method.toUpperCase()} has been confirmed.`
    ]
  );

  // User details for email
  const [users] = await db.query('SELECT full_name, email FROM users WHERE id = ?', [deposit.user_id]);
  if (users && users.length > 0) {
    sendDepositConfirmedEmail(users[0], deposit.amount, txRef).catch(e => console.error(e));
  }

  // Credit referral commission on deposit (5%)
  await creditReferralCommission(deposit.user_id, deposit.amount, 'deposit');

  return { success: true, deposit };
};

const verifyWebhookSignature = (req) => {
  const flwSecret = env.FLUTTERWAVE_WEBHOOK_SECRET;
  const signature = req.headers['verif-hash'];

  if (signature && flwSecret && signature === flwSecret) {
    return true;
  }

  const paystackSignature = req.headers['x-paystack-signature'];
  if (paystackSignature && env.PAYSTACK_SECRET_KEY) {
    const hash = crypto
      .createHmac('sha512', env.PAYSTACK_SECRET_KEY)
      .update(JSON.stringify(req.body))
      .digest('hex');
    return hash === paystackSignature;
  }

  // Allow in dev mode if header matches test secret
  if (req.headers['x-webhook-secret'] === flwSecret) {
    return true;
  }

  return false;
};

module.exports = {
  initiatePayment,
  confirmDeposit,
  verifyWebhookSignature
};

