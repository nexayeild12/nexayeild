-- NexaYield Database Schema
-- Compatible with MySQL 8.0+

CREATE DATABASE IF NOT EXISTS nexayield CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nexayield;

-- Users
CREATE TABLE IF NOT EXISTS users (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name        VARCHAR(120) NOT NULL,
  email            VARCHAR(180) UNIQUE NOT NULL,
  password         VARCHAR(255) NOT NULL,
  phone            VARCHAR(30),
  country          VARCHAR(80) DEFAULT 'Global',
  referral_code    VARCHAR(12) UNIQUE NOT NULL,
  referred_by      INT UNSIGNED NULL,
  kyc_status       ENUM('pending','verified','rejected') DEFAULT 'pending',
  role             ENUM('user','admin') DEFAULT 'user',
  balance          DECIMAL(18,8) DEFAULT 0.00000000,
  total_deposited  DECIMAL(18,8) DEFAULT 0.00000000,
  total_withdrawn  DECIMAL(18,8) DEFAULT 0.00000000,
  total_earned     DECIMAL(18,8) DEFAULT 0.00000000,
  is_active        BOOLEAN DEFAULT TRUE,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_referred_by FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Investment Plans
CREATE TABLE IF NOT EXISTS plans (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(80) NOT NULL,
  slug        VARCHAR(40) UNIQUE NOT NULL,
  rate        DECIMAL(5,2) NOT NULL,     -- percent per cycle (e.g. 4.50 = 4.5%)
  cycle_hours INT DEFAULT 48,
  min_amount  DECIMAL(18,2) NOT NULL,
  max_amount  DECIMAL(18,2) NULL,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Active Investments
CREATE TABLE IF NOT EXISTS investments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  plan_id     INT UNSIGNED NOT NULL,
  principal   DECIMAL(18,8) NOT NULL,
  current_val DECIMAL(18,8) NOT NULL,
  compound    BOOLEAN DEFAULT FALSE,
  status      ENUM('active','completed','cancelled') DEFAULT 'active',
  next_cycle  TIMESTAMP NOT NULL,
  started_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ended_at    TIMESTAMP NULL,
  CONSTRAINT fk_investments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_investments_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT
);

-- Profit Logs
CREATE TABLE IF NOT EXISTS profit_cycles (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  investment_id INT UNSIGNED NULL,
  user_id       INT UNSIGNED NOT NULL,
  amount        DECIMAL(18,8) NOT NULL,
  balance_after DECIMAL(18,8) NOT NULL,
  cycled_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_profit_investment FOREIGN KEY (investment_id) REFERENCES investments(id) ON DELETE SET NULL,
  CONSTRAINT fk_profit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Deposits
CREATE TABLE IF NOT EXISTS deposits (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  amount       DECIMAL(18,8) NOT NULL,
  currency     VARCHAR(10) DEFAULT 'USD',
  method       VARCHAR(40) NOT NULL,
  tx_ref       VARCHAR(120) UNIQUE,
  gateway_ref  VARCHAR(180) NULL,
  status       ENUM('pending','confirmed','failed','rejected') DEFAULT 'pending',
  confirmed_at TIMESTAMP NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_deposits_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Withdrawals
CREATE TABLE IF NOT EXISTS withdrawals (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  amount         DECIMAL(18,8) NOT NULL,
  method         VARCHAR(40) NOT NULL,
  account_detail JSON NOT NULL,
  status         ENUM('pending','processing','paid','rejected') DEFAULT 'pending',
  note           TEXT NULL,
  processed_at   TIMESTAMP NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_withdrawals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Referral Commissions
CREATE TABLE IF NOT EXISTS referral_commissions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  referrer_id INT UNSIGNED NOT NULL,
  referee_id  INT UNSIGNED NOT NULL,
  source      ENUM('deposit','profit') DEFAULT 'deposit',
  amount      DECIMAL(18,8) NOT NULL,
  status      ENUM('pending','credited') DEFAULT 'pending',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ref_referee FOREIGN KEY (referee_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  type       VARCHAR(60) NOT NULL,
  title      VARCHAR(180) NOT NULL,
  body       TEXT NULL,
  is_read    BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_investments_status_cycle ON investments(status, next_cycle);
CREATE INDEX idx_deposits_user ON deposits(user_id, status);
CREATE INDEX idx_withdrawals_user ON withdrawals(user_id, status);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);

