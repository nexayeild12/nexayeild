const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const { verifyJWT } = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/admin');

router.use(verifyJWT, requireAdmin);

// GET /api/admin/stats
router.get('/', async (req, res, next) => {
  try {
    const [userCount] = await db.query('SELECT COUNT(*) as count FROM users');
    const [depSum] = await db.query("SELECT COALESCE(SUM(amount), 0) as total FROM deposits WHERE status = 'confirmed'");
    const [withSum] = await db.query("SELECT COALESCE(SUM(amount), 0) as total FROM withdrawals WHERE status = 'paid'");
    const [invSum] = await db.query("SELECT COALESCE(SUM(current_val), 0) as total, COUNT(*) as count FROM investments WHERE status = 'active'");
    const [pendingWith] = await db.query("SELECT COUNT(*) as count FROM withdrawals WHERE status = 'pending'");
    const [pendingDep] = await db.query("SELECT COUNT(*) as count FROM deposits WHERE status = 'pending'");

    res.status(200).json({
      status: 'success',
      data: {
        total_users: userCount[0]?.count || 0,
        total_deposited: depSum[0]?.total || 0,
        total_withdrawn: withSum[0]?.total || 0,
        active_investments_volume: invSum[0]?.total || 0,
        active_investments_count: invSum[0]?.count || 0,
        pending_withdrawals: pendingWith[0]?.count || 0,
        pending_deposits: pendingDep[0]?.count || 0
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

