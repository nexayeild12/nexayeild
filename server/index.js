const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const db = require('./config/db');
const { errorHandler } = require('./utils/errors');
const { apiLimiter } = require('./middleware/rateLimit');
const { verifyJWT } = require('./middleware/auth');
const { requireAdmin } = require('./middleware/admin');
const { initProfitEngine, runProfitEngine } = require('./services/profit');

// Initialize app
const app = express();
app.set('trust proxy', 1);

// High-speed Gzip / Brotli response compression (reduces payload by 70-80%)
app.use(
  compression({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    }
  })
);

// Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'unsafe-eval'",
          'https://unpkg.com',
          'https://cdn.jsdelivr.net'
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com',
          'https://unpkg.com'
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'https:', 'http:']
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or same-origin)
      callback(null, true);
    },
    credentials: true
  })
);

// Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Serve static frontend from public folder with optimized browser caching
const publicPath = path.resolve(__dirname, '../public');
app.use(
  express.static(publicPath, {
    maxAge: '2h',
    etag: true,
    lastModified: true
  })
);
// Also support explicit /public prefix for static assets and HTML previews
app.use('/public', express.static(publicPath));

// Apply general API rate limiter to all /api/ routes (auth has specific limiter)
app.use('/api', apiLimiter);

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/plans', require('./routes/plans'));
app.use('/api/investments', require('./routes/investments'));
app.use('/api/deposits', require('./routes/deposits'));
app.use('/api/withdrawals', require('./routes/withdrawals'));
app.use('/api/referrals', require('./routes/referrals'));

// Admin Routes
app.use('/api/admin/stats', require('./routes/admin/stats'));
app.use('/api/admin/users', require('./routes/admin/users'));
app.use('/api/admin/deposits', require('./routes/admin/deposits'));
app.use('/api/admin/withdrawals', require('./routes/admin/withdrawals'));
app.use('/api/admin/email', require('./routes/admin/email'));

// Manual trigger for profit engine (Admin only)
app.post('/api/admin/trigger-profit-engine', verifyJWT, requireAdmin, async (req, res, next) => {
  try {
    const result = await runProfitEngine();
    res.json({ status: 'success', result });
  } catch (err) {
    next(err);
  }
});

// Vercel Cron Automated Trigger Endpoint
app.all('/api/cron/profit-engine', async (req, res) => {
  try {
    const result = await runProfitEngine();
    res.status(200).json({ status: 'success', timestamp: new Date().toISOString(), result });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// API root endpoint
app.get('/api', (req, res) => {
  res.json({ status: 'online', app: 'NexaYield API' });
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await db.init();
  } catch (_) {}
  res.json({
    status: 'online',
    app: 'NexaYield',
    mode: db.mode,
    mysql_connected: db.mode === 'mysql',
    ...(db.mode !== 'mysql' && db.lastMysqlError ? { db_warning: db.lastMysqlError } : {}),
    timestamp: new Date().toISOString()
  });
});

// Favicon delivery
app.get('/favicon.ico', (req, res) => res.type('image/svg+xml').sendFile(path.join(publicPath, 'favicon.svg')));
app.get('/favicon.svg', (req, res) => res.type('image/svg+xml').sendFile(path.join(publicPath, 'favicon.svg')));

// Fallback for HTML page routes if requested without .html
app.get('/dashboard', (req, res) => res.sendFile(path.join(publicPath, 'dashboard.html')));
app.get('/login', (req, res) => res.sendFile(path.join(publicPath, 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(publicPath, 'register.html')));
app.get('/deposit', (req, res) => res.sendFile(path.join(publicPath, 'deposit.html')));
app.get('/withdraw', (req, res) => res.sendFile(path.join(publicPath, 'withdraw.html')));
app.get('/transactions', (req, res) => res.sendFile(path.join(publicPath, 'transactions.html')));
app.get('/referrals', (req, res) => res.sendFile(path.join(publicPath, 'referrals.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(publicPath, 'profile.html')));
app.get('/admin/login', (req, res) => res.sendFile(path.join(publicPath, 'admin/login.html')));
app.get('/admin/login.html', (req, res) => res.sendFile(path.join(publicPath, 'admin/login.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(publicPath, 'admin/index.html')));
app.get('/admin.html', (req, res) => res.sendFile(path.join(publicPath, 'admin/index.html')));
app.get('/admin/index', (req, res) => res.sendFile(path.join(publicPath, 'admin/index.html')));
app.get('/admin/index.html', (req, res) => res.sendFile(path.join(publicPath, 'admin/index.html')));
app.get('/admin/users', (req, res) => res.sendFile(path.join(publicPath, 'admin/users.html')));
app.get('/admin/deposits', (req, res) => res.sendFile(path.join(publicPath, 'admin/deposits.html')));
app.get('/admin/withdrawals', (req, res) => res.sendFile(path.join(publicPath, 'admin/withdrawals.html')));
app.get('/admin/settings', (req, res) => res.sendFile(path.join(publicPath, 'admin/settings.html')));

// Global 404 handler for API routes
app.all('/api/*', (req, res) => {
  res.status(404).json({
    status: 'fail',
    message: `Cannot find ${req.originalUrl} on this server`
  });
});

// Central error handler
app.use(errorHandler);

// Start server
const PORT = env.PORT || 5000;
const HOST = '127.0.0.1';

// Anti-crash process guards (keeps server resilient under load)
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Anti-Crash] Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[Anti-Crash] Uncaught Exception:', err.message, err.stack);
});

let server = null;
if (require.main === module) {
  server = app.listen(PORT, HOST, async () => {
    console.log(`====================================================`);
    console.log(` 🚀 NexaYield Investment Platform Server Running`);
    console.log(` 🌐 URL: http://${HOST}:${PORT}`);
    console.log(` 📦 Mode: ${env.NODE_ENV}`);
    console.log(` ⚡ High-Capacity Concurrent Mode: 100+ Active Users`);
    console.log(`====================================================`);

    // Start cron profit cycle engine
    initProfitEngine();
  });

  // Optimize persistent socket reuse under high concurrency
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n⚠️  Port ${PORT} is already in use by an active server process.`);
      console.error(`👉 The application is already running at http://${HOST}:${PORT}`);
      console.error(`👉 To restart: close the existing process or set a different PORT in .env (e.g., PORT=5001).\n`);
      process.exit(0);
    } else {
      console.error('[Server Error]', err);
    }
  });
}

module.exports = { app, server };

