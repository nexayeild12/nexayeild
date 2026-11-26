const { AppError } = require('../utils/errors');

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Forbidden: Administrative access required.', 403));
  }
  next();
};

module.exports = {
  requireAdmin
};

