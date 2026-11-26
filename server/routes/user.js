const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Joi = require('joi');
const db = require('../config/db');
const { verifyJWT } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { AppError } = require('../utils/errors');

router.use(verifyJWT);

// GET /api/user/me
router.get('/me', async (req, res, next) => {
  try {
    const [users] = await db.query(
      `SELECT id, full_name, email, phone, country, referral_code, kyc_status, role,
              balance, total_deposited, total_withdrawn, total_earned, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    // Get count of unread notifications
    const [notifCount] = await db.query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );

    res.status(200).json({
      status: 'success',
      data: {
        user: users[0],
        unreadNotifications: notifCount[0]?.count || 0
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/user/profile
const updateProfileSchema = Joi.object({
  full_name: Joi.string().min(2).max(120),
  phone: Joi.string().allow('', null).max(30),
  country: Joi.string().allow('', null).max(80),
  current_password: Joi.string().allow('', null),
  new_password: Joi.string().min(8).max(100).allow('', null)
});

router.patch('/profile', validate(updateProfileSchema), async (req, res, next) => {
  try {
    const { full_name, phone, country, current_password, new_password } = req.body;
    const userId = req.user.id;

    if (new_password) {
      if (!current_password) {
        return next(new AppError('Current password is required to set a new password', 400));
      }

      const [userRows] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
      const valid = await bcrypt.compare(current_password, userRows[0].password);
      if (!valid) {
        return next(new AppError('Current password does not match.', 400));
      }

      const newHash = await bcrypt.hash(new_password, 12);
      await db.query('UPDATE users SET password = ? WHERE id = ?', [newHash, userId]);
    }

    const updates = [];
    const params = [];

    if (full_name) {
      updates.push('full_name = ?');
      params.push(full_name.trim());
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone);
    }
    if (country !== undefined) {
      updates.push('country = ?');
      params.push(country);
    }

    if (updates.length > 0) {
      params.push(userId);
      await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully'
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/user/stats
router.get('/stats', async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Active investments count and sum
    const [invStats] = await db.query(
      `SELECT COUNT(*) as active_count, COALESCE(SUM(current_val), 0) as active_value, COALESCE(SUM(principal), 0) as principal_value
       FROM investments WHERE user_id = ? AND status = 'active'`,
      [userId]
    );

    // Recent profit cycles (last 7 for charting)
    const [profitHistory] = await db.query(
      `SELECT amount, balance_after, cycled_at 
       FROM profit_cycles 
       WHERE user_id = ? 
       ORDER BY cycled_at DESC 
       LIMIT 10`,
      [userId]
    );

    res.status(200).json({
      status: 'success',
      data: {
        balance: req.user.balance,
        total_deposited: req.user.total_deposited,
        total_withdrawn: req.user.total_withdrawn,
        total_earned: req.user.total_earned,
        active_investments_count: invStats[0]?.active_count || 0,
        active_investments_value: invStats[0]?.active_value || 0,
        profit_history: profitHistory.reverse()
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/user/notifications
router.get('/notifications', async (req, res, next) => {
  try {
    const [notifications] = await db.query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );

    res.status(200).json({
      status: 'success',
      data: { notifications }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/user/notifications/:id/read
router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    await db.query(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    res.status(200).json({
      status: 'success',
      message: 'Notification marked as read'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

