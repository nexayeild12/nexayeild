const db = require('../config/db');
const env = require('../config/env');

const creditReferralCommission = async (refereeId, sourceAmount, source = 'deposit') => {
  try {
    // Find who referred this referee
    const [refereeRows] = await db.query(
      'SELECT id, full_name, referred_by FROM users WHERE id = ? LIMIT 1',
      [refereeId]
    );

    if (!refereeRows || refereeRows.length === 0 || !refereeRows[0].referred_by) {
      return null;
    }

    const referrerId = refereeRows[0].referred_by;
    const commissionPct = Number(env.REFERRAL_COMMISSION_PCT) || 5;
    const commissionAmount = (Number(sourceAmount) * commissionPct) / 100;

    if (commissionAmount <= 0) return null;

    // Insert commission record
    await db.query(
      `INSERT INTO referral_commissions (referrer_id, referee_id, source, amount, status)
       VALUES (?, ?, ?, ?, 'credited')`,
      [referrerId, refereeId, source, commissionAmount]
    );

    // Credit referrer's balance and total_earned
    await db.query(
      `UPDATE users 
       SET balance = balance + ?, total_earned = total_earned + ? 
       WHERE id = ?`,
      [commissionAmount, commissionAmount, referrerId]
    );

    // Send in-app notification
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body)
       VALUES (?, 'referral_bonus', ?, ?)`,
      [
        referrerId,
        'Referral Commission Credited!',
        `You earned $${commissionAmount.toFixed(2)} (${commissionPct}%) from your referral ${refereeRows[0].full_name}'s ${source}.`
      ]
    );

    console.log(`[Referral] Credited $${commissionAmount.toFixed(2)} to referrer #${referrerId} from referee #${refereeId}`);
    return commissionAmount;
  } catch (error) {
    console.error('[Referral Commission Error]', error);
    return null;
  }
};

module.exports = {
  creditReferralCommission
};

