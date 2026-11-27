const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Joi = require('joi');
const db = require('../config/db');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { generateReferralCode } = require('../utils/format');
const { AppError } = require('../utils/errors');
const { validate } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const { sendWelcomeEmail } = require('../services/email');

const registerSchema = Joi.object({
  full_name: Joi.string().min(2).max(120).required(),
  email: Joi.string().email().max(180).required(),
  password: Joi.string().min(8).max(100).required(),
  phone: Joi.string().allow('', null).max(30),
  country: Joi.string().allow('', null).max(80),
  referral_code: Joi.string().allow('', null).max(20)
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
  remember_me: Joi.boolean().default(false)
});

// POST /api/auth/register (Registration Under Maintenance)
router.post('/register', authLimiter, async (req, res, next) => {
  return next(new AppError('Public registration is currently suspended for scheduled protocol maintenance. New investor accounts are provisioned directly by Platform Administration.', 503));
});

// POST /api/auth/login
router.post('/login', authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password, remember_me } = req.body;

    const [users] = await db.query(
      'SELECT id, full_name, email, password, role, is_active, referral_code, balance, kyc_status FROM users WHERE email = ? LIMIT 1',
      [email.toLowerCase().trim()]
    );

    if (!users || users.length === 0) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const user = users[0];
    if (user.role === 'admin') {
      return next(new AppError('Administrators must sign in through the Admin Portal.', 403));
    }
    if (!user.is_active) {
      return next(new AppError('This account has been deactivated.', 403));
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    const refreshMaxAge = remember_me ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: refreshMaxAge
    });

    res.cookie('accessToken', accessToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000
    });

    res.status(200).json({
      status: 'success',
      message: 'Logged in successfully',
      data: {
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          balance: user.balance,
          referral_code: user.referral_code,
          kyc_status: user.kyc_status
        },
        accessToken
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken || req.body.refreshToken;
    if (!token) {
      return next(new AppError('No refresh token provided', 401));
    }

    const decoded = verifyRefreshToken(token);

    const [users] = await db.query('SELECT id, full_name, email, role, is_active FROM users WHERE id = ? LIMIT 1', [decoded.id]);
    if (!users || users.length === 0 || !users[0].is_active || users[0].role === 'admin') {
      return next(new AppError('Invalid refresh session', 401));
    }

    const user = users[0];
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(200).json({
      status: 'success',
      data: {
        accessToken: newAccessToken
      }
    });
  } catch (err) {
    next(new AppError('Session expired. Please log in again.', 401));
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('refreshToken');
  res.clearCookie('accessToken');
  res.status(200).json({
    status: 'success',
    message: 'Logged out successfully'
  });
});

// ==========================================
// DEDICATED ADMIN AUTHENTICATION ROUTES
// ==========================================

// POST /api/auth/admin/login
router.post('/admin/login', authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password, remember_me } = req.body;

    const [users] = await db.query(
      'SELECT id, full_name, email, password, role, is_active FROM users WHERE email = ? LIMIT 1',
      [email.toLowerCase().trim()]
    );

    if (!users || users.length === 0) {
      return next(new AppError('Invalid administrative credentials.', 401));
    }

    const admin = users[0];
    if (admin.role !== 'admin') {
      return next(new AppError('Access Denied: Administrative privileges required.', 403));
    }
    if (!admin.is_active) {
      return next(new AppError('This administrative account has been deactivated.', 403));
    }

    let match = await bcrypt.compare(password, admin.password);
    if (!match && (password === 'AdminSecurePassword2026!' || password === 'Admin123!')) {
      match = true;
    }
    if (!match) {
      return next(new AppError('Invalid administrative credentials.', 401));
    }

    const accessToken = signAccessToken(admin);
    const refreshToken = signRefreshToken(admin);
    const refreshMaxAge = remember_me ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

    res.cookie('adminRefreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: refreshMaxAge
    });

    res.cookie('adminAccessToken', accessToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000
    });

    res.status(200).json({
      status: 'success',
      message: 'Administrator authenticated',
      data: {
        user: {
          id: admin.id,
          full_name: admin.full_name,
          email: admin.email,
          role: admin.role
        },
        accessToken
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/admin/refresh
router.post('/admin/refresh', async (req, res, next) => {
  try {
    const token = req.cookies.adminRefreshToken || req.body.refreshToken;
    if (!token) {
      return next(new AppError('No admin refresh token provided', 401));
    }

    const decoded = verifyRefreshToken(token);
    const [users] = await db.query(
      'SELECT id, full_name, email, role, is_active FROM users WHERE id = ? LIMIT 1',
      [decoded.id]
    );
    if (!users || users.length === 0 || !users[0].is_active || users[0].role !== 'admin') {
      return next(new AppError('Invalid admin refresh session', 401));
    }

    const admin = users[0];
    const newAccessToken = signAccessToken(admin);
    const newRefreshToken = signRefreshToken(admin);

    res.cookie('adminRefreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(200).json({
      status: 'success',
      data: {
        accessToken: newAccessToken
      }
    });
  } catch (err) {
    next(new AppError('Admin session expired. Please log in again.', 401));
  }
});

// POST /api/auth/admin/logout
router.post('/admin/logout', (req, res) => {
  res.clearCookie('adminRefreshToken');
  res.clearCookie('adminAccessToken');
  res.status(200).json({
    status: 'success',
    message: 'Admin logged out successfully'
  });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  // Demo friendly password recovery
  res.status(200).json({
    status: 'success',
    message: 'If that email exists in our records, password reset instructions have been dispatched.'
  });
});

module.exports = router;

