const express = require('express');
const router = express.Router();
const Joi = require('joi');
const db = require('../config/db');
const { verifyJWT } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { AppError } = require('../utils/errors');
const { toSqlDatetime } = require('../utils/format');

router.use(verifyJWT);

// GET /api/investments
router.get('/', async (req, res, next) => {
  try {
    const [investments] = await db.query(
      `SELECT i.*, p.name as plan_name, p.rate as plan_rate, p.cycle_hours
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       WHERE i.user_id = ?
       ORDER BY i.started_at DESC`,
      [req.user.id]
    );

    res.status(200).json({
      status: 'success',
      data: { investments }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/investments
const createInvestmentSchema = Joi.object({
  plan_id: Joi.number().integer().required(),
  amount: Joi.number().positive().required(),
  compound: Joi.boolean().default(false)
});

router.post('/', validate(createInvestmentSchema), async (req, res, next) => {
  try {
    const { plan_id, amount, compound } = req.body;
    const userId = req.user.id;

    // Fetch plan details
    const [plans] = await db.query('SELECT * FROM plans WHERE id = ? AND is_active = 1 LIMIT 1', [plan_id]);
    if (!plans || plans.length === 0) {
      return next(new AppError('Investment plan not found or inactive.', 404));
    }
    const plan = plans[0];

    // Validate minimum and maximum amount
    if (Number(amount) < Number(plan.min_amount)) {
      return next(new AppError(`Minimum investment for ${plan.name} is $${Number(plan.min_amount).toLocaleString()}`, 400));
    }
    if (plan.max_amount && Number(amount) > Number(plan.max_amount)) {
      return next(new AppError(`Maximum investment for ${plan.name} is $${Number(plan.max_amount).toLocaleString()}`, 400));
    }

    // Verify user balance
    const [users] = await db.query('SELECT balance FROM users WHERE id = ? LIMIT 1', [userId]);
    const currentBalance = Number(users[0]?.balance) || 0;

    if (currentBalance < Number(amount)) {
      return next(new AppError(`Insufficient balance. Current balance is $${currentBalance.toFixed(2)}. Please make a deposit.`, 400));
    }

    // Deduct balance
    await db.query('UPDATE users SET balance = balance - ? WHERE id = ?', [amount, userId]);

    // Calculate next_cycle (48 hours from now)
    const nextCycle = toSqlDatetime(new Date(Date.now() + 48 * 60 * 60 * 1000));

    const [result] = await db.query(
      `INSERT INTO investments (user_id, plan_id, principal, current_val, compound, status, next_cycle)
       VALUES (?, ?, ?, ?, ?, 'active', ?)`,
      [userId, plan_id, amount, amount, compound ? 1 : 0, nextCycle]
    );

    // In-app notification
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'investment_started', ?, ?)`,
      [
        userId,
        'Investment Activated',
        `Successfully invested $${Number(amount).toFixed(2)} into ${plan.name} at ${plan.rate}% every 48 hours.`
      ]
    );

    res.status(201).json({
      status: 'success',
      message: 'Investment started successfully',
      data: {
        investmentId: result.insertId,
        amount,
        plan_name: plan.name,
        compound,
        next_cycle: nextCycle
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/investments/:id
router.get('/:id', async (req, res, next) => {
  try {
    const [investments] = await db.query(
      `SELECT i.*, p.name as plan_name, p.rate as plan_rate, p.cycle_hours
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       WHERE i.id = ? AND i.user_id = ?
       LIMIT 1`,
      [req.params.id, req.user.id]
    );

    if (!investments || investments.length === 0) {
      return next(new AppError('Investment not found', 404));
    }

    const [cycles] = await db.query(
      'SELECT * FROM profit_cycles WHERE investment_id = ? ORDER BY cycled_at DESC',
      [req.params.id]
    );

    res.status(200).json({
      status: 'success',
      data: {
        investment: investments[0],
        cycles
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

