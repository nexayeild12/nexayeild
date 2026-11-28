const express = require('express');
const router = express.Router();
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const db = require('../../config/db');
const { verifyJWT } = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/admin');
const { validate } = require('../../middleware/validate');
const { AppError } = require('../../utils/errors');
const { generateReferralCode, generateTxRef, toSqlDatetime } = require('../../utils/format');
const { sendWelcomeEmail, sendAdminProvisionedUserEmail } = require('../../services/email');

router.use(verifyJWT, requireAdmin);

// GET /api/admin/users
router.get('/', async (req, res, next) => {
  try {
    const [users] = await db.query(
      `SELECT id, full_name, email, phone, country, referral_code, kyc_status, role,
              balance, total_deposited, total_withdrawn, total_earned, is_active, created_at
       FROM users
       ORDER BY created_at DESC`
    );

    res.status(200).json({
      status: 'success',
      data: { users }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users (Admin provisions/registers new user)
const createUserSchema = Joi.object({
  full_name: Joi.string().min(2).max(120).required(),
  email: Joi.string().email().max(180).required(),
  password: Joi.string().min(6).max(100).required(),
  phone: Joi.string().allow('', null).max(30),
  country: Joi.string().allow('', null).max(80).default('Global'),
  role: Joi.string().valid('user', 'admin').default('user'),
  balance: Joi.number().min(0).default(0),
  kyc_status: Joi.string().valid('pending', 'verified', 'rejected').default('verified'),
  referral_code: Joi.string().allow('', null).max(12),
  referred_by: Joi.string().allow('', null).max(12),
  plan_id: Joi.number().integer().allow(null, 0).optional()
});

router.post('/', validate(createUserSchema), async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      password,
      phone,
      country,
      role = 'user',
      balance = 0,
      kyc_status = 'verified',
      referral_code,
      referred_by,
      plan_id = null
    } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already in use
    const [existing] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
    if (existing && existing.length > 0) {
      return next(new AppError('An account with this email already exists.', 400));
    }

    // Check plan if specified
    let selectedPlan = null;
    if (plan_id && Number(plan_id) > 0) {
      const [plans] = await db.query('SELECT * FROM plans WHERE id = ? AND is_active = 1 LIMIT 1', [plan_id]);
      if (plans && plans.length > 0) {
        selectedPlan = plans[0];
      }
    }

    // Resolve referred_by if referral code provided
    let referredById = null;
    if (referred_by) {
      const [refUser] = await db.query('SELECT id FROM users WHERE referral_code = ? LIMIT 1', [referred_by.trim().toUpperCase()]);
      if (refUser && refUser.length > 0) {
        referredById = refUser[0].id;
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const finalRefCode = referral_code ? referral_code.trim().toUpperCase().slice(0, 12) : generateReferralCode(full_name);

    // Ensure referral code is unique
    const [existingRef] = await db.query('SELECT id FROM users WHERE referral_code = ? LIMIT 1', [finalRefCode]);
    if (existingRef && existingRef.length > 0) {
      if (referral_code) {
        return next(new AppError('This referral code is already assigned to another investor.', 400));
      }
    }
    const uniqueRefCode = existingRef && existingRef.length > 0 ? generateReferralCode(full_name) : finalRefCode;
    
    // If a plan is selected and balance is lower than plan min, set to plan min_amount
    let initialBal = Number(balance) || 0;
    if (selectedPlan && initialBal < Number(selectedPlan.min_amount)) {
      initialBal = Number(selectedPlan.min_amount);
    }

    const [result] = await db.query(
      `INSERT INTO users (full_name, email, password, phone, country, referral_code, referred_by, role, balance, total_deposited, kyc_status, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        full_name.trim(),
        normalizedEmail,
        hashedPassword,
        phone || '',
        country || 'Global',
        uniqueRefCode,
        referredById,
        role,
        initialBal,
        initialBal, // Count initial balance towards total deposited
        kyc_status
      ]
    );

    const newUserId = result.insertId;

    // If initial balance > 0, log a confirmed deposit record for audit trail
    if (initialBal > 0) {
      const txRef = generateTxRef('ADMIN-INIT');
      await db.query(
        `INSERT INTO deposits (user_id, amount, currency, method, tx_ref, status, confirmed_at)
         VALUES (?, ?, 'USD', 'admin_provisioned', ?, 'confirmed', CURRENT_TIMESTAMP)`,
        [newUserId, initialBal, txRef]
      );
    }

    // If plan was selected, create active investment
    let createdInvestment = null;
    if (selectedPlan) {
      const cycleHours = selectedPlan.cycle_hours || 48;
      const nextCycle = toSqlDatetime(new Date(Date.now() + cycleHours * 60 * 60 * 1000));
      
      const [invResult] = await db.query(
        `INSERT INTO investments (user_id, plan_id, principal, current_val, compound, status, next_cycle)
         VALUES (?, ?, ?, ?, 1, 'active', ?)`,
        [newUserId, selectedPlan.id, initialBal, initialBal, nextCycle]
      );

      createdInvestment = {
        id: invResult.insertId,
        plan_id: selectedPlan.id,
        plan_name: selectedPlan.name,
        principal: initialBal,
        next_cycle: nextCycle
      };

      // In-app notification
      await db.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES (?, 'investment_started', ?, ?)`,
        [
          newUserId,
          'Investment Plan Activated',
          `Your investment of $${initialBal.toFixed(2)} into ${selectedPlan.name} is active at ${selectedPlan.rate}% compounding every ${cycleHours}h.`
        ]
      );
    }

    const newUser = {
      id: newUserId,
      full_name: full_name.trim(),
      email: normalizedEmail,
      phone: phone || '',
      country: country || 'Global',
      role,
      balance: initialBal,
      total_deposited: initialBal,
      kyc_status,
      referral_code: uniqueRefCode,
      is_active: 1
    };

    // Await email delivery before returning so serverless functions (Vercel) do not terminate before SMTP completes
    let emailResult = null;
    try {
      emailResult = await sendAdminProvisionedUserEmail({
        user: newUser,
        rawPassword: password,
        plan: selectedPlan,
        initialDeposit: initialBal,
        investment: createdInvestment
      });
    } catch (e) {
      console.error('[Admin User Provision Email Warning]', e.message);
      emailResult = { failed: true, error: e.message };
    }

    const emailSent = Boolean(emailResult && !emailResult.failed && !emailResult.simulated);

    res.status(201).json({
      status: 'success',
      message: `Investor registered, activated${emailSent ? ', and congratulations email delivered' : ''}${selectedPlan ? ` with ${selectedPlan.name} plan active.` : '.'}`,
      data: {
        user: newUser,
        plan: selectedPlan,
        investment: createdInvestment,
        email_sent: emailSent
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id (Full Account & Money Manipulation)
const updateUserSchema = Joi.object({
  full_name: Joi.string().min(2).max(120),
  email: Joi.string().email().max(180),
  phone: Joi.string().allow('', null).max(30),
  country: Joi.string().allow('', null).max(80),
  password: Joi.string().min(6).max(100),
  role: Joi.string().valid('user', 'admin'),
  kyc_status: Joi.string().valid('pending', 'verified', 'rejected'),
  is_active: Joi.boolean(),
  balance: Joi.number().min(0),
  balance_adjustment: Joi.number().allow(0),
  total_deposited: Joi.number().min(0),
  total_withdrawn: Joi.number().min(0),
  total_earned: Joi.number().min(0),
  audit_note: Joi.string().allow('', null)
});

router.patch('/:id', validate(updateUserSchema), async (req, res, next) => {
  try {
    const userId = req.params.id;
    const {
      full_name,
      email,
      phone,
      country,
      password,
      role,
      kyc_status,
      is_active,
      balance,
      balance_adjustment,
      total_deposited,
      total_withdrawn,
      total_earned,
      audit_note
    } = req.body;

    // Check user exists
    const [existing] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!existing || existing.length === 0) {
      return next(new AppError('User not found', 404));
    }
    const currentUser = existing[0];

    // Check email uniqueness if changing email
    if (email && email.toLowerCase().trim() !== currentUser.email.toLowerCase()) {
      const [emailCheck] = await db.query('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1', [email.toLowerCase().trim(), userId]);
      if (emailCheck && emailCheck.length > 0) {
        return next(new AppError('Another user is already using this email address.', 400));
      }
    }

    const updates = [];
    const params = [];

    if (full_name !== undefined) {
      updates.push('full_name = ?');
      params.push(full_name.trim());
    }
    if (email !== undefined) {
      updates.push('email = ?');
      params.push(email.toLowerCase().trim());
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone);
    }
    if (country !== undefined) {
      updates.push('country = ?');
      params.push(country);
    }
    if (password !== undefined && password.trim().length >= 6) {
      const hashedPassword = await bcrypt.hash(password, 12);
      updates.push('password = ?');
      params.push(hashedPassword);
    }
    if (role !== undefined) {
      updates.push('role = ?');
      params.push(role);
    }
    if (kyc_status !== undefined) {
      updates.push('kyc_status = ?');
      params.push(kyc_status);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(is_active ? 1 : 0);
    }
    // Money / Capital Overrides
    if (balance !== undefined) {
      updates.push('balance = ?');
      params.push(Number(balance));
    }
    if (balance_adjustment !== undefined && Number(balance_adjustment) !== 0) {
      updates.push('balance = balance + ?');
      params.push(Number(balance_adjustment));
    }
    if (total_deposited !== undefined) {
      updates.push('total_deposited = ?');
      params.push(Number(total_deposited));
    }
    if (total_withdrawn !== undefined) {
      updates.push('total_withdrawn = ?');
      params.push(Number(total_withdrawn));
    }
    if (total_earned !== undefined) {
      updates.push('total_earned = ?');
      params.push(Number(total_earned));
    }

    if (updates.length === 0) {
      return next(new AppError('No valid update fields provided', 400));
    }

    params.push(userId);
    await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    // If audit transaction requested or balance adjusted, log notification
    if (balance_adjustment && Number(balance_adjustment) !== 0) {
      const isPositive = Number(balance_adjustment) > 0;
      await db.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES (?, 'admin_adjustment', ?, ?)`,
        [
          userId,
          isPositive ? 'Portfolio Capital Credited' : 'Portfolio Adjustment',
          `An administrative balance adjustment of ${isPositive ? '+' : ''}$${Number(balance_adjustment).toFixed(2)} was applied to your portfolio. ${audit_note ? `Note: ${audit_note}` : ''}`
        ]
      );
    }

    // Return fresh updated user
    const [refreshed] = await db.query(
      `SELECT id, full_name, email, phone, country, referral_code, kyc_status, role,
              balance, total_deposited, total_withdrawn, total_earned, is_active, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );

    res.status(200).json({
      status: 'success',
      message: 'User account and capital data updated successfully',
      data: { user: refreshed[0] }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/inject-profit (Credit arbitrary profit to user)
router.post('/:id/inject-profit', async (req, res, next) => {
  try {
    const userId = req.params.id;
    const { amount, note = 'Administrative Yield Credit' } = req.body;
    const profitAmt = Number(amount);

    if (isNaN(profitAmt) || profitAmt <= 0) {
      return next(new AppError('Invalid profit amount', 400));
    }

    // Credit balance & total_earned
    await db.query(
      `UPDATE users 
       SET balance = balance + ?, total_earned = total_earned + ?
       WHERE id = ?`,
      [profitAmt, profitAmt, userId]
    );

    const [userRow] = await db.query('SELECT balance FROM users WHERE id = ? LIMIT 1', [userId]);
    const balanceAfter = userRow ? userRow[0].balance : profitAmt;

    // Log to profit_cycles
    await db.query(
      `INSERT INTO profit_cycles (investment_id, user_id, amount, balance_after)
       VALUES (NULL, ?, ?, ?)`,
      [userId, profitAmt, balanceAfter]
    );

    // Notification
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'profit_credit', ?, ?)`,
      [
        userId,
        'Cycle Yield Distributed',
        `+$${profitAmt.toFixed(2)} distributed to your wallet. (${note})`
      ]
    );

    res.status(200).json({
      status: 'success',
      message: `+$${profitAmt.toFixed(2)} profit successfully credited to user`,
      data: { balance: balanceAfter }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/balance  — Quick add or deduct balance
// Body: { action: 'add'|'deduct', amount: number, note: string }
router.post('/:id/balance', async (req, res, next) => {
  try {
    const userId = req.params.id;
    const { action, amount, note } = req.body;
    const adj = Number(amount);

    if (!['add', 'deduct'].includes(action)) {
      return res.status(400).json({ status: 'fail', message: "action must be 'add' or 'deduct'" });
    }
    if (isNaN(adj) || adj <= 0) {
      return res.status(400).json({ status: 'fail', message: 'amount must be a positive number' });
    }

    // Fetch current balance
    const [rows] = await db.query('SELECT balance, full_name FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    const currentBalance = Number(rows[0].balance);

    if (action === 'deduct' && adj > currentBalance) {
      return res.status(400).json({
        status: 'fail',
        message: `Deduction of $${adj.toFixed(2)} exceeds current balance of $${currentBalance.toFixed(2)}`
      });
    }

    let newBalance;
    if (action === 'add') {
      await db.query(
        'UPDATE users SET balance = balance + ?, total_deposited = total_deposited + ? WHERE id = ?',
        [adj, adj, userId]
      );
      newBalance = currentBalance + adj;
    } else {
      await db.query(
        'UPDATE users SET balance = balance - ?, total_withdrawn = total_withdrawn + ? WHERE id = ?',
        [adj, adj, userId]
      );
      newBalance = currentBalance - adj;
    }

    // Notification to user
    const verb = action === 'add' ? 'credited to' : 'deducted from';
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'admin_balance', ?, ?)`,
      [
        userId,
        action === 'add' ? 'Balance Credited' : 'Balance Adjusted',
        `$${adj.toFixed(2)} has been ${verb} your wallet by administration.${note ? ` Note: ${note}` : ''}`
      ]
    );

    res.status(200).json({
      status: 'success',
      message: `$${adj.toFixed(2)} ${action === 'add' ? 'added to' : 'deducted from'} investor balance.`,
      data: {
        user_id: userId,
        action,
        amount: adj,
        previous_balance: currentBalance,
        new_balance: newBalance
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/unlock-withdrawal
// Clears (completes) all active investments so user can withdraw immediately
router.post('/:id/unlock-withdrawal', async (req, res, next) => {
  try {
    const userId = req.params.id;

    const [rows] = await db.query('SELECT full_name FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    const [activeInvs] = await db.query(
      `SELECT id FROM investments WHERE user_id = ? AND status = 'active'`,
      [userId]
    );

    if (!activeInvs || activeInvs.length === 0) {
      return res.status(200).json({ status: 'success', message: 'No active investments to unlock — user can already withdraw.' });
    }

    // Complete all active investments for this user
    await db.query(
      `UPDATE investments SET status = 'completed', ended_at = ? WHERE user_id = ? AND status = 'active'`,
      [toSqlDatetime(), userId]
    );

    // Notify user
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'withdrawal_unlocked', ?, ?)`,
      [
        userId,
        'Withdrawal Unlocked',
        'Your investment cycle has been completed by administration. You may now submit a withdrawal request.'
      ]
    );

    res.status(200).json({
      status: 'success',
      message: `Withdrawal unlocked — ${activeInvs.length} active investment(s) marked as completed.`,
      data: { unlocked_investments: activeInvs.length }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/reset-credentials
// Generates a new temp password, hashes + saves it, returns plaintext to admin for display only
router.post('/:id/reset-credentials', async (req, res, next) => {
  try {
    const userId = req.params.id;

    const [rows] = await db.query('SELECT id, full_name, email FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!rows || rows.length === 0) {
      return next(new AppError('User not found', 404));
    }
    const user = rows[0];

    // Generate a readable temp password: NX-XXXXX-XX!
    const segment = () => Math.random().toString(36).substring(2, 7).toUpperCase();
    const tempPassword = `NX-${segment()}-${segment().slice(0, 2)}!`;

    const hashed = await bcrypt.hash(tempPassword, 12);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);

    res.status(200).json({
      status: 'success',
      data: {
        user_id: userId,
        full_name: user.full_name,
        email: user.email,
        temp_password: tempPassword,
        note: 'Password has been reset. Share credentials securely. The investor can change it after login.'
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/resend-welcome
// Resends the congratulations, payment & plan confirmation email to an existing user
router.post('/:id/resend-welcome', async (req, res, next) => {
  try {
    const userId = req.params.id;
    const [rows] = await db.query(
      'SELECT id, full_name, email, referral_code, balance, total_deposited FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (!rows || rows.length === 0) {
      return next(new AppError('User not found', 404));
    }
    const user = rows[0];

    const [invRows] = await db.query(
      `SELECT i.id, i.plan_id, i.principal, i.next_cycle, p.name AS plan_name, p.rate, p.cycle_hours
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       WHERE i.user_id = ?
       ORDER BY i.id DESC
       LIMIT 1`,
      [userId]
    );

    const inv = invRows && invRows.length > 0 ? invRows[0] : null;
    const plan = inv ? { id: inv.plan_id, name: inv.plan_name, rate: inv.rate, cycle_hours: inv.cycle_hours } : null;
    const investment = inv ? { id: inv.id, plan_id: inv.plan_id, plan_name: inv.plan_name, principal: inv.principal, next_cycle: inv.next_cycle } : null;
    const initialDeposit = Number(inv?.principal || user.total_deposited || user.balance || 0);

    const emailResult = await sendAdminProvisionedUserEmail({
      user,
      rawPassword: 'Use your existing password',
      plan,
      initialDeposit,
      investment
    });

    const emailSent = Boolean(emailResult && !emailResult.failed && !emailResult.simulated);
    if (!emailSent) {
      return res.status(500).json({
        status: 'fail',
        message: emailResult?.error || 'Email delivery failed or SMTP is in simulation mode.',
        data: { email_sent: false, to: user.email }
      });
    }

    res.status(200).json({
      status: 'success',
      message: `Congratulations email delivered to ${user.email}`,
      data: { email_sent: true, to: user.email }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id (Permanently delete user)
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.params.id;

    // Prevent admin from deleting themselves
    if (String(req.user.id) === String(userId)) {
      return next(new AppError('You cannot delete your own active administrative account.', 400));
    }

    // Cascade delete related records
    await db.query('DELETE FROM notifications WHERE user_id = ?', [userId]);
    await db.query('DELETE FROM profit_cycles WHERE user_id = ?', [userId]);
    await db.query('DELETE FROM investments WHERE user_id = ?', [userId]);
    await db.query('DELETE FROM deposits WHERE user_id = ?', [userId]);
    await db.query('DELETE FROM withdrawals WHERE user_id = ?', [userId]);
    await db.query('DELETE FROM referral_commissions WHERE referrer_id = ? OR referee_id = ?', [userId, userId]);
    await db.query('DELETE FROM users WHERE id = ?', [userId]);

    res.status(200).json({
      status: 'success',
      message: 'Investor account and all associated data permanently deleted.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

