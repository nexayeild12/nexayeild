const express = require('express');
const router = express.Router();
const Joi = require('joi');
const db = require('../config/db');
const { verifyJWT } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { AppError } = require('../utils/errors');

router.use(verifyJWT);

// GET /api/withdrawals/status — Check if user can withdraw right now
router.get('/status', async (req, res, next) => {
  try {
    const userId = req.user.id;

    // KYC check
    const [userRow2] = await db.query(
      'SELECT balance, kyc_status FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    const kyc = userRow2?.[0]?.kyc_status;
    const balance = Number(userRow2?.[0]?.balance) || 0;

    if (!kyc || kyc !== 'verified') {
      return res.status(200).json({
        status: 'success',
        data: {
          locked: true,
          reason: 'kyc_pending',
          kyc_status: kyc || 'pending',
          balance,
          message: kyc === 'rejected'
            ? 'KYC rejected. Contact support.'
            : 'Account pending KYC verification.'
        }
      });
    }

    const [activeInvestments] = await db.query(
      `SELECT i.id, i.next_cycle, p.name AS plan_name, p.cycle_hours
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       WHERE i.user_id = ? AND i.status = 'active'
       ORDER BY i.next_cycle ASC`,
      [userId]
    );

    if (!activeInvestments || activeInvestments.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: { locked: false, balance }
      });
    }

    const latestCycle = activeInvestments.reduce((latest, inv) => {
      const t = new Date(inv.next_cycle).getTime();
      return t > latest ? t : latest;
    }, 0);

    const maturityDate = new Date(latestCycle);
    const msLeft = maturityDate - new Date();
    const hoursLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)));

    res.status(200).json({
      status: 'success',
      data: {
        locked: true,
        balance,
        active_investments: activeInvestments.length,
        earliest_unlock: maturityDate.toISOString(),
        hours_remaining: hoursLeft,
        plan_name: activeInvestments[0].plan_name
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/withdrawals
router.get('/', async (req, res, next) => {
  try {
    const [withdrawals] = await db.query(
      'SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );

    // Format account_detail if string
    const formatted = withdrawals.map(w => ({
      ...w,
      account_detail: typeof w.account_detail === 'string' ? JSON.parse(w.account_detail) : w.account_detail
    }));

    res.status(200).json({
      status: 'success',
      data: { withdrawals: formatted }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/withdrawals
const createWithdrawalSchema = Joi.object({
  amount: Joi.number().positive().min(20).required(),
  method: Joi.string().valid('bank_transfer', 'bank_wire', 'usdt_trc20', 'usdt_erc20', 'bitcoin', 'ethereum').required(),
  account_detail: Joi.object().required()
});

router.post('/', validate(createWithdrawalSchema), async (req, res, next) => {
  try {
    const { amount, method, account_detail } = req.body;
    const userId = req.user.id;

    // ── KYC Pending Block: users must be verified before withdrawing ──
    const [userKycRow] = await db.query(
      'SELECT kyc_status, full_name FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    const kyc = userKycRow?.[0]?.kyc_status;
    if (!kyc || kyc !== 'verified') {
      return res.status(403).json({
        status: 'fail',
        code: 'KYC_PENDING',
        message: kyc === 'rejected'
          ? 'Your KYC verification was rejected. Please contact support to resolve your account status before withdrawing.'
          : 'Your account is pending KYC verification. Withdrawals are available once your identity is verified by administration.'
      });
    }

    // ── Withdrawal Lock: block while any active investment is still running ──
    const [activeInvestments] = await db.query(
      `SELECT i.id, i.next_cycle, i.started_at, p.name AS plan_name, p.cycle_hours
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       WHERE i.user_id = ? AND i.status = 'active'
       ORDER BY i.next_cycle ASC`,
      [userId]
    );

    if (activeInvestments && activeInvestments.length > 0) {
      // Find the latest next_cycle among all active investments
      const latestCycle = activeInvestments.reduce((latest, inv) => {
        const t = new Date(inv.next_cycle).getTime();
        return t > latest ? t : latest;
      }, 0);

      const maturityDate = new Date(latestCycle);
      const now = new Date();
      const msLeft = maturityDate - now;
      const hoursLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)));

      return res.status(403).json({
        status: 'fail',
        code: 'WITHDRAWAL_LOCKED',
        message: `Withdrawals are locked while your investment plan is active. Your funds will be available after the current cycle completes.`,
        data: {
          locked: true,
          active_investments: activeInvestments.length,
          earliest_unlock: maturityDate.toISOString(),
          hours_remaining: hoursLeft,
          plan_name: activeInvestments[0].plan_name
        }
      });
    }

    // Check user balance
    const [users] = await db.query('SELECT balance, full_name, email FROM users WHERE id = ? LIMIT 1', [userId]);
    const currentBalance = Number(users[0]?.balance) || 0;

    if (currentBalance < Number(amount)) {
      return next(new AppError(`Insufficient funds for withdrawal. Available balance: $${currentBalance.toFixed(2)}`, 400));
    }

    // Deduct from balance
    await db.query('UPDATE users SET balance = balance - ? WHERE id = ?', [amount, userId]);

    // Insert withdrawal
    const [result] = await db.query(
      `INSERT INTO withdrawals (user_id, amount, method, account_detail, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [userId, amount, method, JSON.stringify(account_detail)]
    );

    // Create in-app notification
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'withdrawal_requested', ?, ?)`,
      [
        userId,
        'Withdrawal Submitted',
        `Your withdrawal request of $${Number(amount).toFixed(2)} via ${method} is pending administrative review.`
      ]
    );

    res.status(201).json({
      status: 'success',
      message: 'Withdrawal request submitted successfully.',
      data: {
        withdrawalId: result.insertId,
        amount,
        status: 'pending'
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

