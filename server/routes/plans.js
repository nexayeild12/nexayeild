const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/plans
router.get('/', async (req, res, next) => {
  try {
    const [plans] = await db.query(
      'SELECT id, name, slug, rate, cycle_hours, min_amount, max_amount, is_active FROM plans WHERE is_active = 1 ORDER BY min_amount ASC'
    );

    res.status(200).json({
      status: 'success',
      data: { plans }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

