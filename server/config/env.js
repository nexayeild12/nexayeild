require('dotenv').config();
const Joi = require('joi');

const envSchema = Joi.object({
  PORT: Joi.number().default(5000),
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  
  // Database
  DATABASE_URL: Joi.string().allow('').optional(),
  MYSQL_URL: Joi.string().allow('').optional(),
  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(3306),
  DB_NAME: Joi.string().default('nexayield'),
  DB_USER: Joi.string().default('root'),
  DB_PASS: Joi.string().allow('').default(''),
  DB_SSL: Joi.string().valid('true', 'false').default('false'),
  
  // JWT
  JWT_ACCESS_SECRET: Joi.string().default('nexayield_super_secure_access_secret_key_minimum_64_characters_long_crypto_2026'),
  JWT_REFRESH_SECRET: Joi.string().default('nexayield_super_secure_refresh_secret_key_minimum_64_characters_long_crypto_2026'),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL: Joi.string().default('7d'),
  
  // Bcrypt
  BCRYPT_ROUNDS: Joi.number().default(12),
  
  // Email
  SMTP_HOST: Joi.string().default('smtp.resend.com'),
  SMTP_PORT: Joi.number().default(465),
  SMTP_USER: Joi.string().default('resend'),
  SMTP_PASS: Joi.string().allow('').default(''),
  EMAIL_FROM: Joi.string().default('noreply@nexayield.com'),
  
  // Payment
  FLUTTERWAVE_PUBLIC_KEY: Joi.string().allow('').default(''),
  FLUTTERWAVE_SECRET_KEY: Joi.string().allow('').default(''),
  FLUTTERWAVE_WEBHOOK_SECRET: Joi.string().allow('').default('nexayield_flw_secret_hash_2026'),
  PAYSTACK_SECRET_KEY: Joi.string().allow('').default(''),
  
  // App
  APP_URL: Joi.string().default('http://localhost:5000'),
  REFERRAL_COMMISSION_PCT: Joi.number().default(5)
}).unknown(true);

const { error, value: envVars } = envSchema.validate(process.env);
if (error) {
  console.warn(`[Config] Environment warning: ${error.message}`);
}

module.exports = envVars;

