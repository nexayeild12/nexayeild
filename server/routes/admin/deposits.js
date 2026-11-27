const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { verifyJWT } = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/admin');
const { confirmDeposit } = require('../../services/payment');
const { toSqlDatetime } = require('../../utils/format');

router.use(verifyJWT, requireAdmin);

// GET /api/admin/deposits
router.get('/', async (req, res, next) => {
  try {
    const [deposits] = await db.query(
      `SELECT d.*, u.full_name, u.email
       FROM deposits d
       JOIN users u ON d.user_id = u.id
       ORDER BY d.created_at DESC`
    );

    res.status(200).json({
      status: 'success',
      data: { deposits }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/deposits/:id/confirm
router.patch('/:id/confirm', async (req, res, next) => {
  try {
    const [deposits] = await db.query('SELECT tx_ref FROM deposits WHERE id = ? LIMIT 1', [req.params.id]);
    if (!deposits || deposits.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Deposit not found' });
    }

    const result = await confirmDeposit(deposits[0].tx_ref, 'ADMIN-MANUAL-' + Date.now());
    res.status(200).json({
      status: 'success',
      message: 'Deposit confirmed manually by Admin — capital credited to investor wallet!',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/deposits/:id/reject
router.patch('/:id/reject', async (req, res, next) => {
  try {
    const depositId = req.params.id;
    const { note = 'Deposit rejected by administration' } = req.body || {};

    const [deposits] = await db.query('SELECT * FROM deposits WHERE id = ? LIMIT 1', [depositId]);
    if (!deposits || deposits.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Deposit record not found' });
    }

    const dep = deposits[0];
    if (dep.status === 'confirmed') {
      return res.status(400).json({ status: 'fail', message: 'Cannot reject an already confirmed deposit' });
    }

    await db.query(
      `UPDATE deposits SET status = 'rejected', gateway_ref = ? WHERE id = ?`,
      [note, depositId]
    );

    // Notify user
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'deposit_rejected', ?, ?)`,
      [
        dep.user_id,
        'Deposit Request Declined',
        `Your deposit of $${Number(dep.amount).toFixed(2)} via ${dep.method.toUpperCase()} could not be verified and was declined. Reason: ${note}`
      ]
    );

    res.status(200).json({
      status: 'success',
      message: 'Deposit request has been rejected and investor notified.'
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/deposits/manual (Admin injects deposit for any user)
router.post('/manual', async (req, res, next) => {
  try {
    const { user_id, amount, method = 'admin_deposit', status = 'confirmed', note } = req.body;
    const depAmount = Number(amount);

    if (!user_id || isNaN(depAmount) || depAmount <= 0) {
      return res.status(400).json({ status: 'fail', message: 'Valid user_id and amount are required' });
    }

    const txRef = 'ADMIN-DEP-' + Date.now();
    const isConfirmed = status === 'confirmed';

    const [result] = await db.query(
      `INSERT INTO deposits (user_id, amount, currency, method, tx_ref, gateway_ref, status, confirmed_at)
       VALUES (?, ?, 'USD', ?, ?, ?, ?, ?)`,
      [
        user_id,
        depAmount,
        method,
        txRef,
        note || 'Admin Manual Credit',
        status,
        isConfirmed ? toSqlDatetime() : null
      ]
    );

    // If confirmed, credit user balance & total_deposited
    if (isConfirmed) {
      await db.query(
        `UPDATE users 
         SET balance = balance + ?, total_deposited = total_deposited + ?
         WHERE id = ?`,
        [depAmount, depAmount, user_id]
      );

      // Notification
      await db.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES (?, 'deposit_confirmed', ?, ?)`,
        [
          user_id,
          'Deposit Confirmed',
          `Your deposit of $${depAmount.toFixed(2)} has been confirmed and credited to your wallet.`
        ]
      );
    }

    res.status(201).json({
      status: 'success',
      message: `Deposit of $${depAmount.toFixed(2)} recorded (${status})`,
      data: { id: result.insertId, tx_ref: txRef }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/deposits/:id (Admin removes deposit record)
router.delete('/:id', async (req, res, next) => {
  try {
    const depositId = req.params.id;
    await db.query('DELETE FROM deposits WHERE id = ?', [depositId]);
    res.status(200).json({ status: 'success', message: 'Deposit record deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

