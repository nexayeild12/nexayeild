const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { verifyJWT } = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/admin');
const { validate } = require('../../middleware/validate');
const { getSmtpStatus, testSmtpConnection, initTransporter } = require('../../services/email');
const fs = require('fs');
const path = require('path');

router.use(verifyJWT, requireAdmin);

// GET /api/admin/email/status
router.get('/status', (req, res) => {
  const status = getSmtpStatus();
  res.status(200).json({
    status: 'success',
    data: status
  });
});

// POST /api/admin/email/test
const testEmailSchema = Joi.object({
  to: Joi.string().email().required()
});

router.post('/test', validate(testEmailSchema), async (req, res, next) => {
  try {
    const { to } = req.body;
    const result = await testSmtpConnection(to);

    if (result.success) {
      return res.status(200).json({
        status: 'success',
        message: result.message,
        data: result
      });
    }

    return res.status(400).json({
      status: 'fail',
      message: result.error || result.message,
      data: result
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/email/save-env (Allows admin to configure real SMTP from the admin panel)
const saveSmtpSchema = Joi.object({
  host: Joi.string().required(),
  port: Joi.number().required(),
  user: Joi.string().required(),
  pass: Joi.string().required(),
  from: Joi.string().email().optional(),
  service: Joi.string().allow('', null).optional()
});

router.post('/save-env', validate(saveSmtpSchema), async (req, res, next) => {
  try {
    const { host, port, user, pass, from, service } = req.body;
    const envPath = path.resolve(__dirname, '../../../.env');

    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8');
    }

    const updates = {
      SMTP_HOST: host.trim(),
      SMTP_PORT: String(port).trim(),
      SMTP_USER: user.trim(),
      SMTP_PASS: pass.trim(),
      EMAIL_FROM: from ? from.trim() : user.trim()
    };
    if (service) updates.SMTP_SERVICE = service.trim();

    for (const [key, val] of Object.entries(updates)) {
      const regex = new RegExp(`^${key}=.*$`, 'm');
      if (regex.test(envContent)) {
        envContent = envContent.replace(regex, `${key}=${val}`);
      } else {
        envContent += `\n${key}=${val}`;
      }
      process.env[key] = val;
    }

    let persistedToDisk = false;
    if (!process.env.VERCEL) {
      try {
        fs.writeFileSync(envPath, envContent, 'utf8');
        persistedToDisk = true;
      } catch (fsErr) {
        console.warn('[Email Config] Could not persist .env to disk (read-only fs):', fsErr.message);
      }
    }

    // Re-initialize transporter
    initTransporter({
      host: updates.SMTP_HOST,
      port: updates.SMTP_PORT,
      user: updates.SMTP_USER,
      pass: updates.SMTP_PASS,
      service: updates.SMTP_SERVICE
    });

    res.status(200).json({
      status: 'success',
      message: persistedToDisk
        ? 'SMTP settings updated and saved. You can now send a test email to verify!'
        : 'SMTP settings applied for this runtime session. To persist permanently on Vercel, add these variables in Vercel Project Settings.',
      data: getSmtpStatus()
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
