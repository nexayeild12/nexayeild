const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
const env = require('./env');

class DatabaseWrapper {
  constructor() {
    this.mode = 'mysql'; // 'mysql' or 'sqlite'
    this.mysqlPool = null;
    this.sqliteDb = null;
    this.initialized = false;
    this.initPromise = null;
    this.lastMysqlError = null;
  }

  async init() {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this._doInit().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  async _doInit() {
    if (this.initialized) return;

    // Try connecting to MySQL first
    try {
      let pool;
      const dbUrl = env.DATABASE_URL || env.MYSQL_URL;

      if (dbUrl) {
        pool = mysql.createPool(dbUrl);
      } else {
        const useSsl = env.DB_SSL === 'true' || (env.DB_HOST && env.DB_HOST.includes('aivencloud.com'));
        pool = mysql.createPool({
          host: env.DB_HOST,
          port: env.DB_PORT,
          user: env.DB_USER,
          password: env.DB_PASS,
          database: env.DB_NAME,
          waitForConnections: true,
          connectionLimit: 25,
          maxIdle: 10,
          idleTimeout: 60000,
          enableKeepAlive: true,
          queueLimit: 0,
          decimalNumbers: true,
          ssl: useSsl ? { rejectUnauthorized: false } : undefined
        });
      }

      // Quick test
      const conn = await pool.getConnection();
      await conn.ping();
      conn.release();

      this.mysqlPool = pool;
      this.mode = 'mysql';
      await this.initMysqlSchema();
      this.initialized = true;
      console.log(`[Database] Connected successfully to MySQL (${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME})`);
      return;
    } catch (err) {
      this.lastMysqlError = err.message;
      console.warn(`[Database] MySQL unavailable (${err.message}). Initializing local SQLite engine fallback...`);
    }

    // Fallback to SQLite
    try {
      const sqlite3 = require('sqlite3').verbose();
      const dbDir = process.env.VERCEL
        ? '/tmp'
        : path.resolve(__dirname, '../../database');
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }
      const sqlitePath = path.join(dbDir, 'nexayield.sqlite');
      
      await new Promise((resolve, reject) => {
        this.sqliteDb = new sqlite3.Database(sqlitePath, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });

      // High-performance Pragmas for 100+ concurrent requests (WAL mode prevents database locks)
      await this.runSqlite('PRAGMA journal_mode = WAL;');
      await this.runSqlite('PRAGMA synchronous = NORMAL;');
      await this.runSqlite('PRAGMA busy_timeout = 10000;');
      await this.runSqlite('PRAGMA cache_size = -64000;');
      await this.runSqlite('PRAGMA temp_store = MEMORY;');
      await this.runSqlite('PRAGMA mmap_size = 268435456;');

      this.mode = 'sqlite';
      await this.initSqliteSchema();
      this.initialized = true;
      console.log(`[Database] SQLite fallback active (${sqlitePath})`);
    } catch (sqliteErr) {
      console.error('[Database] Failed to initialize SQLite fallback:', sqliteErr);
      throw sqliteErr;
    }
  }

  async initMysqlSchema() {
    const tables = [
      `CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(180) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        phone VARCHAR(30),
        country VARCHAR(80) DEFAULT 'Global',
        referral_code VARCHAR(12) UNIQUE NOT NULL,
        referred_by INT UNSIGNED NULL,
        kyc_status ENUM('pending','verified','rejected') DEFAULT 'pending',
        role ENUM('user','admin') DEFAULT 'user',
        balance DECIMAL(18,8) DEFAULT 0.00000000,
        total_deposited DECIMAL(18,8) DEFAULT 0.00000000,
        total_withdrawn DECIMAL(18,8) DEFAULT 0.00000000,
        total_earned DECIMAL(18,8) DEFAULT 0.00000000,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_users_referred_by FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS plans (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        slug VARCHAR(40) UNIQUE NOT NULL,
        rate DECIMAL(5,2) NOT NULL,
        cycle_hours INT DEFAULT 48,
        min_amount DECIMAL(18,2) NOT NULL,
        max_amount DECIMAL(18,2) NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS investments (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        plan_id INT UNSIGNED NOT NULL,
        principal DECIMAL(18,8) NOT NULL,
        current_val DECIMAL(18,8) NOT NULL,
        compound BOOLEAN DEFAULT FALSE,
        status ENUM('active','completed','cancelled') DEFAULT 'active',
        next_cycle TIMESTAMP NOT NULL,
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ended_at TIMESTAMP NULL,
        CONSTRAINT fk_investments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_investments_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS profit_cycles (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        investment_id INT UNSIGNED NULL,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(18,8) NOT NULL,
        balance_after DECIMAL(18,8) NOT NULL,
        cycled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_profit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS deposits (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(18,8) NOT NULL,
        currency VARCHAR(10) DEFAULT 'USD',
        method VARCHAR(40) NOT NULL,
        tx_ref VARCHAR(120) UNIQUE,
        gateway_ref VARCHAR(180) NULL,
        status ENUM('pending','confirmed','failed','rejected') DEFAULT 'pending',
        confirmed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_deposits_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS withdrawals (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(18,8) NOT NULL,
        method VARCHAR(40) NOT NULL,
        account_detail JSON NOT NULL,
        status ENUM('pending','processing','paid','rejected') DEFAULT 'pending',
        note TEXT NULL,
        processed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_withdrawals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS referral_commissions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        referrer_id INT UNSIGNED NOT NULL,
        referee_id INT UNSIGNED NOT NULL,
        source ENUM('deposit','profit') DEFAULT 'deposit',
        amount DECIMAL(18,8) NOT NULL,
        status ENUM('pending','credited') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_ref_referee FOREIGN KEY (referee_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS notifications (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        type VARCHAR(60) NOT NULL,
        title VARCHAR(180) NOT NULL,
        body TEXT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    ];

    for (const sql of tables) {
      await this.mysqlPool.query(sql);
    }

    // Check if plans exist, seed if empty
    const [planRows] = await this.mysqlPool.query('SELECT COUNT(*) as count FROM plans');
    if (!planRows || planRows[0].count === 0) {
      await this.mysqlPool.query(
        `INSERT INTO plans (name, slug, rate, cycle_hours, min_amount, max_amount, is_active) VALUES 
         ('Starter Yield', 'starter', 3.50, 48, 100.00, 2499.00, 1),
         ('Growth Compound', 'growth', 4.80, 48, 2500.00, 9999.00, 1),
         ('Institutional Premier', 'institutional', 6.20, 48, 10000.00, 250000.00, 1)`
      );
    }

    // Check if admin user exists, seed if empty
    const [adminRows] = await this.mysqlPool.query("SELECT COUNT(*) as count FROM users WHERE email = 'admin@nexayield.com'");
    if (!adminRows || adminRows[0].count === 0) {
      const bcrypt = require('bcryptjs');
      const adminHash = bcrypt.hashSync('Admin123!', 12);
      await this.mysqlPool.query(
        `INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES 
         (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['System Administrator', 'admin@nexayield.com', adminHash, '+2348012345678', 'Global', 'ADMIN888', 'verified', 'admin', 50000, 50000, 0, 12450]
      );
    }

    // Check if demo user exists
    const [userRows] = await this.mysqlPool.query("SELECT COUNT(*) as count FROM users WHERE email = 'investor@nexayield.com'");
    if (!userRows || userRows[0].count === 0) {
      const bcrypt = require('bcryptjs');
      const investorHash = bcrypt.hashSync('Investor123!', 12);
      await this.mysqlPool.query(
        `INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES 
         (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Alex Morgan', 'investor@nexayield.com', investorHash, '+2348098765432', 'Global', 'ALEX999', 'verified', 'user', 5420.50, 10000.00, 2500.00, 1840.50]
      );
    }
  }

  async initSqliteSchema() {
    const bcrypt = require('bcryptjs');
    const adminHash = bcrypt.hashSync('Admin123!', 12);
    const investorHash = bcrypt.hashSync('Investor123!', 12);

    const tables = [
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone TEXT,
        country TEXT DEFAULT 'Global',
        referral_code TEXT UNIQUE NOT NULL,
        referred_by INTEGER,
        kyc_status TEXT DEFAULT 'pending',
        role TEXT DEFAULT 'user',
        balance REAL DEFAULT 0,
        total_deposited REAL DEFAULT 0,
        total_withdrawn REAL DEFAULT 0,
        total_earned REAL DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        rate REAL NOT NULL,
        cycle_hours INTEGER DEFAULT 48,
        min_amount REAL NOT NULL,
        max_amount REAL,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS investments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        plan_id INTEGER NOT NULL,
        principal REAL NOT NULL,
        current_val REAL NOT NULL,
        compound INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active',
        next_cycle DATETIME NOT NULL,
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        ended_at DATETIME
      )`,
      `CREATE TABLE IF NOT EXISTS profit_cycles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        investment_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        balance_after REAL NOT NULL,
        cycled_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS deposits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        currency TEXT DEFAULT 'USD',
        method TEXT NOT NULL,
        tx_ref TEXT UNIQUE,
        gateway_ref TEXT,
        status TEXT DEFAULT 'pending',
        confirmed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS withdrawals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        method TEXT NOT NULL,
        account_detail TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        note TEXT,
        processed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS referral_commissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        referrer_id INTEGER NOT NULL,
        referee_id INTEGER NOT NULL,
        source TEXT DEFAULT 'deposit',
        amount REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`
    ];

    for (const sql of tables) {
      await this.runSqlite(sql);
    }

    // High-performance Indexes for instant queries under concurrent load
    const indexes = [
      `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
      `CREATE INDEX IF NOT EXISTS idx_users_ref ON users(referral_code)`,
      `CREATE INDEX IF NOT EXISTS idx_investments_user ON investments(user_id, status)`,
      `CREATE INDEX IF NOT EXISTS idx_investments_cycle ON investments(status, next_cycle)`,
      `CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id, status)`,
      `CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id, status)`,
      `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read)`,
      `CREATE INDEX IF NOT EXISTS idx_profit_cycles_user ON profit_cycles(user_id)`
    ];
    for (const idx of indexes) {
      await this.runSqlite(idx);
    }

    // Check if plans exist, seed if empty
    const plansCount = await this.getSqlite('SELECT COUNT(*) as count FROM plans');
    if (!plansCount || plansCount.count === 0) {
      await this.runSqlite(
        `INSERT INTO plans (name, slug, rate, cycle_hours, min_amount, max_amount, is_active) VALUES 
         ('Starter Yield', 'starter', 3.50, 48, 100.00, 2499.00, 1),
         ('Growth Compound', 'growth', 4.80, 48, 2500.00, 9999.00, 1),
         ('Institutional Premier', 'institutional', 6.20, 48, 10000.00, 250000.00, 1)`
      );
    }

    // Check if admin user exists, seed if empty
    const adminCount = await this.getSqlite("SELECT COUNT(*) as count FROM users WHERE email = 'admin@nexayield.com'");
    if (!adminCount || adminCount.count === 0) {
      await this.runSqlite(
        `INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES 
         (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['System Administrator', 'admin@nexayield.com', adminHash, '+2348012345678', 'Nigeria', 'ADMIN888', 'verified', 'admin', 50000, 50000, 0, 12450]
      );
    }

    // Check if demo user exists
    const userCount = await this.getSqlite("SELECT COUNT(*) as count FROM users WHERE email = 'investor@nexayield.com'");
    if (!userCount || userCount.count === 0) {
      await this.runSqlite(
        `INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES 
         (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Alex Morgan', 'investor@nexayield.com', investorHash, '+2348098765432', 'Nigeria', 'ALEX999', 'verified', 'user', 5420.50, 10000.00, 2500.00, 1840.50]
      );
    }
  }

  runSqlite(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.sqliteDb.run(sql, params, function (err) {
        if (err) return reject(err);
        resolve({ insertId: this.lastID, affectedRows: this.changes });
      });
    });
  }

  getSqlite(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.sqliteDb.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  allSqlite(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.sqliteDb.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  async query(sql, params = []) {
    if (!this.initialized) {
      await this.init();
    }

    if (this.mode === 'mysql') {
      return this.mysqlPool.query(sql, params);
    }

    // SQLite adapter
    // Normalize SQL from MySQL to SQLite if needed
    let normalizedSql = sql
      .replace(/NOW\(\)/gi, "datetime('now')")
      .replace(/INTERVAL\s+(\d+)\s+HOUR/gi, "'+$1 hours'")
      .replace(/DATE_ADD\(([^,]+),\s*'\+(\d+)\s+hours'\)/gi, "datetime($1, '+$2 hours')")
      .replace(/(?<!CURRENT_)TIMESTAMP/gi, 'DATETIME')
      .replace(/CURRENT_DATETIME/gi, 'CURRENT_TIMESTAMP');

    const trimmed = normalizedSql.trim().toUpperCase();

    if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH')) {
      const rows = await this.allSqlite(normalizedSql, params);
      return [rows];
    } else {
      const result = await this.runSqlite(normalizedSql, params);
      return [{ insertId: result.insertId, affectedRows: result.affectedRows }];
    }
  }
}

const dbInstance = new DatabaseWrapper();
// Pre-initialize
dbInstance.init().catch(err => console.error('[Database Init Error]', err));

module.exports = dbInstance;

