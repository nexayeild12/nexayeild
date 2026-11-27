const cron = require('node-cron');
const db = require('../config/db');
const { sendProfitCreditEmail } = require('./email');
const { creditReferralCommission } = require('./referral');
const { toSqlDatetime } = require('../utils/format');

const runProfitEngine = async () => {
  console.log('[Profit Engine] Scanning active investments for due cycles...');
  try {
    const nowIso = toSqlDatetime();
    const nextCycleSql = toSqlDatetime(new Date(Date.now() + 48 * 60 * 60 * 1000));

    // Query active investments whose next cycle has arrived
    const [investments] = await db.query(
      `SELECT i.id, i.user_id, i.plan_id, i.principal, i.current_val, i.compound, i.next_cycle,
              p.rate, p.name as plan_name,
              u.full_name, u.email, u.balance
       FROM investments i
       JOIN plans p ON i.plan_id = p.id
       JOIN users u ON i.user_id = u.id
       WHERE i.status = 'active' AND i.next_cycle <= ?`,
      [nowIso]
    );

    if (!investments || investments.length === 0) {
      console.log('[Profit Engine] No investments due for cycle right now.');
      return { processed: 0 };
    }

    console.log(`[Profit Engine] Found ${investments.length} investment(s) ready for payout.`);

    let count = 0;
    for (const inv of investments) {
      const currentVal = Number(inv.current_val);
      const rate = Number(inv.rate);
      const profit = Number((currentVal * (rate / 100)).toFixed(8));

      let updatedVal = currentVal;
      let newBalance = Number(inv.balance);

      if (inv.compound) {
        updatedVal = Number((currentVal + profit).toFixed(8));
        // Compounded: current_val increases; user's total_earned increases
        await db.query(
          `UPDATE investments 
           SET current_val = ?, 
               next_cycle = ? 
           WHERE id = ?`,
          [updatedVal, nextCycleSql, inv.id]
        );
        await db.query(
          `UPDATE users 
           SET total_earned = total_earned + ? 
           WHERE id = ?`,
          [profit, inv.user_id]
        );
        newBalance = Number(inv.balance);
      } else {
        // Simple payout: credited directly to user's spendable balance
        newBalance = Number((newBalance + profit).toFixed(8));
        await db.query(
          `UPDATE investments 
           SET next_cycle = ? 
           WHERE id = ?`,
          [nextCycleSql, inv.id]
        );
        await db.query(
          `UPDATE users 
           SET balance = balance + ?, total_earned = total_earned + ? 
           WHERE id = ?`,
          [profit, profit, inv.user_id]
        );
      }

      // Record profit cycle log
      await db.query(
        `INSERT INTO profit_cycles (investment_id, user_id, amount, balance_after)
         VALUES (?, ?, ?, ?)`,
        [inv.id, inv.user_id, profit, newBalance]
      );

      // Notification
      await db.query(
        `INSERT INTO notifications (user_id, type, title, body)
         VALUES (?, 'profit_credited', ?, ?)`,
        [
          inv.user_id,
          'Profit Credited: +$' + profit.toFixed(2),
          `Your 48-hour cycle for ${inv.plan_name} generated +$${profit.toFixed(2)} (${rate}%). Mode: ${inv.compound ? 'Compounded to Principal' : 'Credited to Balance'}.`
        ]
      );

      // Transactional email
      sendProfitCreditEmail(
        { email: inv.email, full_name: inv.full_name },
        profit,
        updatedVal
      ).catch(e => console.error('[Profit Email Error]', e));

      // Referral commission on profit (5%)
      await creditReferralCommission(inv.user_id, profit, 'profit');

      count++;
    }

    console.log(`[Profit Engine] Successfully processed ${count} cycle(s).`);
    return { processed: count };
  } catch (error) {
    console.error('[Profit Engine Error]', error);
    return { error: error.message };
  }
};

// Cron: every 15 minutes
const initProfitEngine = () => {
  cron.schedule('*/15 * * * *', () => {
    runProfitEngine();
  });
  console.log('[Profit Engine] Scheduler registered (every 15 minutes).');
};

module.exports = {
  runProfitEngine,
  initProfitEngine
};

