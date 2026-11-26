/**
 * Database Seeder for NexaYield
 * Works with both MySQL and SQLite
 */
const db = require('../config/db');

async function seed() {
  console.log('[Seeder] Initializing database connection...');
  await db.init();
  console.log(`[Seeder] Database mode: ${db.mode}`);

  if (db.mode === 'mysql') {
    await db.initMysqlSchema();
  } else {
    await db.initSqliteSchema();
  }

  const [users] = await db.query('SELECT id, full_name, email, role, balance FROM users');
  const [plans] = await db.query('SELECT id, name, rate, min_amount FROM plans');

  console.log('\n--- Seeded Plans ---');
  plans.forEach(p => console.log(`• ${p.name}: +${p.rate}% every 48h (Min: $${p.min_amount})`));

  console.log('\n--- Seeded Users ---');
  users.forEach(u => console.log(`• [${u.role.toUpperCase()}] ${u.full_name} (${u.email}) - Balance: $${Number(u.balance).toFixed(2)}`));

  console.log('\n✅ Database seeded successfully and ready for production!');
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seeder error:', err);
  process.exit(1);
});
