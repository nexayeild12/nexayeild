const { verifyAccessToken } = require('../utils/jwt');
const { AppError } = require('../utils/errors');
const db = require('../config/db');

const verifyJWT = async (req, res, next) => {
  try {
    let token = null;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.originalUrl.startsWith('/api/admin') && req.cookies && req.cookies.adminAccessToken) {
      token = req.cookies.adminAccessToken;
    } else if (!req.originalUrl.startsWith('/api/admin') && req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    const decoded = verifyAccessToken(token);

    // Fetch user from DB to ensure still active and valid
    const [users] = await db.query(
      'SELECT id, full_name, email, role, kyc_status, balance, total_deposited, total_withdrawn, total_earned, is_active FROM users WHERE id = ? LIMIT 1',
      [decoded.id]
    );

    if (!users || users.length === 0) {
      return next(new AppError('User belonging to this token no longer exists.', 401));
    }

    const user = users[0];
    if (!user.is_active) {
      return next(new AppError('Your account has been deactivated. Contact support.', 403));
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please refresh your session.', 401, { code: 'TOKEN_EXPIRED' }));
    }
    return next(new AppError('Invalid authentication token.', 401));
  }
};

module.exports = {
  verifyJWT
};

