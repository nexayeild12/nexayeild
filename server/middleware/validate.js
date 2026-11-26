const { AppError } = require('../utils/errors');

const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const details = error.details.map((detail) => ({
        message: detail.message.replace(/['"]/g, ''),
        path: detail.path
      }));
      return next(new AppError('Validation failed: ' + details.map(d => d.message).join(', '), 422, details));
    }

    req[property] = value;
    next();
  };
};

module.exports = {
  validate
};

