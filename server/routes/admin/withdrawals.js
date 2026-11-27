const express = require('express');
const router = express.Router();
const Joi = require('joi');
const db = require('../../config/db');
const { verifyJWT } = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/admin');
const { validate } = require('../../middleware/validate');
const { sendWithdrawalStatusEmail } = require('../../services/email');
const { AppError } = require('../../utils/errors');
const { toSqlDatetime } = require('../../utils/format');

router.use(verifyJWT, requireAdmin);

// GET /api/admin/withdrawals
router.get('/', async (req, res, next) => {
  try {
    const [withdrawals] = await db.query(
      `SELECT w.*, u.full_name, u.email
       FROM withdrawals w
       JOIN users u ON w.user_id = u.id
       ORDER BY w.created_at DESC`
    );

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

// PATCH /api/admin/withdrawals/:id/process
const processWithdrawalSchema = Joi.object({
  status: Joi.string().valid('paid', 'rejected', 'processing').required(),
  note: Joi.string().allow('', null)
});

router.patch('/:id/process', validate(processWithdrawalSchema), async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const withdrawalId = req.params.id;

    const [rows] = await db.query(
      `SELECT w.*, u.full_name, u.email
       FROM withdrawals w
       JOIN users u ON w.user_id = u.id
       WHERE w.id = ? LIMIT 1`,
      [withdrawalId]
    );

    if (!rows || rows.length === 0) {
      return next(new AppError('Withdrawal record not found', 404));
    }

    const item = rows[0];
    if (item.status === 'paid' || item.status === 'rejected') {
      return next(new AppError(`Withdrawal has already been marked as ${item.status}.`, 400));
    }

    const nowIso = toSqlDatetime();

    // If rejected, refund balance to user
    if (status === 'rejected') {
      await db.query(
        'UPDATE users SET balance = balance + ? WHERE id = ?',
        [item.amount, item.user_id]
      );
    } else if (status === 'paid') {
      // Add to user's total_withdrawn
      await db.query(
        'UPDATE users SET total_withdrawn = total_withdrawn + ? WHERE id = ?',
        [item.amount, item.user_id]
      );
    }

    // Update withdrawal record
    await db.query(
      `UPDATE withdrawals 
       SET status = ?, note = ?, processed_at = ? 
       WHERE id = ?`,
      [status, note || '', nowIso, withdrawalId]
    );

    // In-app notification
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'withdrawal_update', ?, ?)`,
      [
        item.user_id,
        `Withdrawal ${status.toUpperCase()}`,
        `Your withdrawal request of $${Number(item.amount).toFixed(2)} has been ${status}. ${note ? `Note: ${note}` : ''}`
      ]
    );

    // Email notification
    sendWithdrawalStatusEmail(
      { full_name: item.full_name, email: item.email },
      item.amount,
      status,
      note
    ).catch(e => console.error(e));

    res.status(200).json({
      status: 'success',
      message: `Withdrawal successfully marked as ${status}`
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/withdrawals/manual (Admin logs custom withdrawal)
router.post('/manual', async (req, res, next) => {
  try {
    const { user_id, amount, method = 'bank_transfer', account_detail = {}, status = 'paid', note } = req.body;
    const withAmount = Number(amount);

    if (!user_id || isNaN(withAmount) || withAmount <= 0) {
      return res.status(400).json({ status: 'fail', message: 'Valid user_id and amount are required' });
    }

    const isPaid = status === 'paid';
    const nowIso = toSqlDatetime();

    const [result] = await db.query(
      `INSERT INTO withdrawals (user_id, amount, method, account_detail, status, note, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        withAmount,
        method,
        JSON.stringify(account_detail),
        status,
        note || 'Admin recorded',
        isPaid ? nowIso : null
      ]
    );

    // If paid, deduct balance and add to total_withdrawn
    if (isPaid) {
      await db.query(
        `UPDATE users 
         SET balance = CASE WHEN balance > ? THEN balance - ? ELSE 0 END, total_withdrawn = total_withdrawn + ?
         WHERE id = ?`,
        [withAmount, withAmount, withAmount, user_id]
      );
    }

    res.status(201).json({
      status: 'success',
      message: `Withdrawal of $${withAmount.toFixed(2)} logged (${status})`,
      data: { id: result.insertId }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/withdrawals/:id (Admin removes withdrawal record)
router.delete('/:id', async (req, res, next) => {
  try {
    const withdrawalId = req.params.id;
    await db.query('DELETE FROM withdrawals WHERE id = ?', [withdrawalId]);
    res.status(200).json({ status: 'success', message: 'Withdrawal record deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

