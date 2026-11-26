-- NexaYield Database Initial Seeds

USE nexayield;

-- Seed Plans
INSERT INTO plans (name, slug, rate, cycle_hours, min_amount, max_amount, is_active) VALUES
('Starter Yield', 'starter', 3.50, 48, 100.00, 2499.00, TRUE),
('Growth Compound', 'growth', 4.80, 48, 2500.00, 9999.00, TRUE),
('Institutional Premier', 'institutional', 6.20, 48, 10000.00, 250000.00, TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name), rate=VALUES(rate), min_amount=VALUES(min_amount), max_amount=VALUES(max_amount);

-- Seed Default Admin User: admin@nexayield.com / Admin123!
-- Password hash generated with bcrypt 12 rounds for 'Admin123!'
INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES
('System Administrator', 'admin@nexayield.com', '$2a$12$qyQquMJ1LfXuFOwBEJUNfuwIywXgHLnaW.Ib7B.pC1tF2tzAYVwCG', '+2348012345678', 'Global', 'ADMIN888', 'verified', 'admin', 50000.00000000, 50000.00000000, 0.00000000, 12450.00000000)
ON DUPLICATE KEY UPDATE role='admin';

-- Seed Demo Investor: investor@nexayield.com / Investor123!
-- Password hash for 'Investor123!'
INSERT INTO users (full_name, email, password, phone, country, referral_code, kyc_status, role, balance, total_deposited, total_withdrawn, total_earned) VALUES
('Alex Morgan', 'investor@nexayield.com', '$2a$12$a8IYNYU.Ec0kMZKa6ORK4OR9WkaQa8lEDPLSKWqmAWf9P3U6kIYve', '+2348098765432', 'Global', 'ALEX999', 'verified', 'user', 5420.50000000, 10000.00000000, 2500.00000000, 1840.50000000)
ON DUPLICATE KEY UPDATE balance=VALUES(balance);

