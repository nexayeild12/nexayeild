const express = require('express');
const router = express.Router();
const Joi = require('joi');
const db = require('../config/db');
const { verifyJWT } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { initiatePayment, confirmDeposit, verifyWebhookSignature } = require('../services/payment');
const { AppError } = require('../utils/errors');

// GET /api/deposits
router.get('/', verifyJWT, async (req, res, next) => {
  try {
    const [deposits] = await db.query(
      'SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );

    res.status(200).json({
      status: 'success',
      data: { deposits }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/deposits/initiate
const initiateSchema = Joi.object({
  amount: Joi.number().positive().min(10).required(),
  currency: Joi.string().default('USD'),
  method: Joi.string().valid('apple_card', 'btc', 'crypto', 'connect_card', 'flutterwave', 'paystack', 'bank_transfer').required(),
  payment_details: Joi.object().optional()
});

router.post('/initiate', verifyJWT, validate(initiateSchema), async (req, res, next) => {
  try {
    const { amount, currency, method, payment_details } = req.body;

    const result = await initiatePayment({
      userId: req.user.id,
      amount,
      currency,
      method,
      paymentDetails: payment_details
    });

    res.status(200).json({
      status: 'success',
      message: 'Deposit initialized',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/deposits/webhook (Payment Gateway Webhook)
router.post('/webhook', async (req, res, next) => {
  try {
    const isValid = verifyWebhookSignature(req);
    if (!isValid && process.env.NODE_ENV === 'production') {
      return res.status(401).json({ status: 'fail', message: 'Invalid webhook signature' });
    }

    const payload = req.body;
    let txRef = payload.data?.tx_ref || payload.data?.reference || payload.tx_ref;
    let gatewayRef = payload.data?.id || payload.data?.flw_ref || payload.data?.reference;

    if (!txRef) {
      return res.status(400).json({ status: 'fail', message: 'Missing transaction reference in payload' });
    }

    const result = await confirmDeposit(txRef, String(gatewayRef));
    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    console.error('[Webhook Processing Error]', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/deposits/verify-payment & /api/deposits/simulate-confirm (Instant gateway verification)
router.post(['/verify-payment', '/simulate-confirm'], verifyJWT, async (req, res, next) => {
  try {
    const { tx_ref } = req.body;
    if (!tx_ref) {
      return next(new AppError('tx_ref is required', 400));
    }

    // Ensure transaction belongs to user unless admin
    const [dep] = await db.query('SELECT user_id FROM deposits WHERE tx_ref = ? LIMIT 1', [tx_ref]);
    if (!dep || dep.length === 0) {
      return next(new AppError('Transaction not found', 404));
    }
    if (dep[0].user_id !== req.user.id && req.user.role !== 'admin') {
      return next(new AppError('Unauthorized', 403));
    }

    const gwRef = req.body.gateway_ref || req.body.tx_hash || ('CONFIRMED-' + (req.body.channel || 'DIRECT').toUpperCase() + '-' + Date.now());
    const result = await confirmDeposit(tx_ref, gwRef);
    res.status(200).json({
      status: 'success',
      message: 'Payment verification succeeded and balance credited!',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

