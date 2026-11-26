const rateLimit = require('express-rate-limit');

// Rate limiting: 100 req/min on auth routes
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100,
  skip: (req) => process.env.NODE_ENV === 'test',
  message: {
    status: 'fail',
    message: 'Too many authentication attempts from this IP, please try again after 60 seconds.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// High-capacity Rate limiting: 3,000 req/min on general data routes
// Enables 100+ concurrent active investors with 0 false-positive lockouts
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 3000,
  skip: (req) => process.env.NODE_ENV === 'test',
  message: {
    status: 'fail',
    message: 'Too many requests from this IP. Please slow down.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  authLimiter,
  apiLimiter
};

