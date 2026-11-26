const express = require('express');
const router = express.Router();
const db = require('../config/db');
const env = require('../config/env');
const { verifyJWT } = require('../middleware/auth');

router.use(verifyJWT);

// GET /api/referrals
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;

    // List referred users
    const [referrals] = await db.query(
      `SELECT id, full_name, email, kyc_status, total_deposited, created_at
       FROM users
       WHERE referred_by = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    // List commissions
    const [commissions] = await db.query(
      `SELECT rc.*, u.full_name as referee_name
       FROM referral_commissions rc
       JOIN users u ON rc.referee_id = u.id
       WHERE rc.referrer_id = ?
       ORDER BY rc.created_at DESC`,
      [userId]
    );

    // Total commissions
    const totalCommissions = commissions.reduce((sum, c) => sum + Number(c.amount || 0), 0);

    const referralLink = `${env.APP_URL}/register.html?ref=${req.user.referral_code}`;

    res.status(200).json({
      status: 'success',
      data: {
        referral_code: req.user.referral_code,
        referral_link: referralLink,
        commission_rate: Number(env.REFERRAL_COMMISSION_PCT) || 5,
        total_referrals: referrals.length,
        total_commission: totalCommissions,
        referrals,
        commissions
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

