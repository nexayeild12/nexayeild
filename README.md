# NexaYield — Full-Stack Automated Investment Platform

High-yield automated fintech investment platform built with vanilla HTML5/CSS3/ES2022+ frontend, Node.js + Express backend, MySQL 8.0+ database, JWT access/refresh token rotation, automated bi-daily profit engine with exponential compounding, Flutterwave/Paystack payments, and real-time administrative controls.

---

## 🌟 Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 (Design Tokens, Grid, Flexbox), Vanilla JS (ES2022+)
- **Icons:** Lucide Icons (CDN)
- **Fonts:** Google Fonts (Syne display 700/800 + DM Sans body 300/400/500)
- **Backend:** Node.js (v18+) & Express.js
- **Database:** MySQL 8.0+ via `mysql2/promise` (with automatic, resilient zero-config SQLite fallback for local development when MySQL is offline)
- **Authentication:** JWT access tokens (15m TTL) + refresh tokens (7d TTL, HttpOnly cookies) + bcrypt (12 rounds)
- **Payment Gateways:** Flutterwave, Paystack (Nigerian & Global markets), Crypto (USDT TRC20/ERC20, BTC), and sandbox payment simulator
- **Email:** Nodemailer (SMTP / Resend)
- **Scheduler:** `node-cron` 15-minute precision automated profit and compounding engine

---

## 📁 Project Architecture

```
nexayield/
├── public/
│   ├── index.html          # Modern high-converting landing page
│   ├── login.html          # Authentication with remember-me
│   ├── register.html       # Account creation with password strength meter
│   ├── dashboard.html      # Investor console with live canvas chart
│   ├── deposit.html        # Multi-gateway funding + sandbox simulator
│   ├── withdraw.html       # Bank & Crypto payout requests
│   ├── transactions.html   # Full timestamped ledger
│   ├── referrals.html      # 5% affiliate program & referral tree
│   ├── profile.html        # User settings & KYC badge
│   ├── admin/
│   │   ├── index.html      # Superuser overview & profit trigger
│   │   ├── users.html      # Investor management & balance adjustments
│   │   ├── deposits.html   # Inflow review & instant approvals
│   │   ├── withdrawals.html # Payout approval/rejection modal
│   │   └── settings.html   # Tier configuration & cron telemetry
│   ├── css/
│   │   ├── tokens.css      # Design tokens (all custom properties)
│   │   ├── base.css        # Reset, typography, utilities
│   │   ├── components.css  # Buttons, cards, inputs, badges, modals
│   │   ├── layout.css      # Nav, sidebar, page wrappers
│   │   └── pages/
│   │       ├── landing.css
│   │       ├── dashboard.css
│   │       └── admin.css
│   └── js/
│       ├── main.js         # Lucide icons init, toast alert system, auth state
│       ├── auth.js         # Login, register, JWT auto-refresh logic
│       ├── dashboard.js    # Canvas portfolio growth chart & stats polling
│       ├── deposit.js      # Flutterwave/Paystack flow & sandbox simulator
│       ├── withdraw.js     # Form validation & balance comparison
│       ├── calculator.js   # Compound & simple interest simulator
│       ├── referrals.js    # Clipboard referral copy & commission log
│       └── admin/
│           ├── overview.js # Global metrics & manual cron trigger
│           ├── users.js    # User search & balance adjustments
│           └── approvals.js # Deposit/withdrawal reviews
├── server/
│   ├── index.js            # Express server entry point
│   ├── config/
│   │   ├── db.js           # MySQL connection pool + SQLite fallback
│   │   └── env.js          # Joi-validated environment variables
│   ├── middleware/
│   │   ├── auth.js         # JWT verify middleware
│   │   ├── admin.js        # Superuser role check
│   │   ├── rateLimit.js    # 10 req/min auth & 100 req/min API limiters
│   │   └── validate.js     # Joi schema validation
│   ├── routes/
│   │   ├── auth.js         # Register, login, refresh, logout
│   │   ├── user.js         # Profile, portfolio stats, notifications
│   │   ├── plans.js        # Tier list and rates
│   │   ├── investments.js  # Activate 48-hour compounding plans
│   │   ├── deposits.js     # Initiate payment & gateway webhooks
│   │   ├── withdrawals.js  # Payout requests
│   │   ├── referrals.js    # Affiliate stats & commissions
│   │   └── admin/
│   │       ├── stats.js
│   │       ├── users.js
│   │       ├── deposits.js
│   │       └── withdrawals.js
│   ├── services/
│   │   ├── profit.js       # Bi-daily cron calculation & yield crediting
│   │   ├── payment.js      # Flutterwave/Paystack payment & webhook verification
│   │   ├── email.js        # Transactional email notifications
│   │   └── referral.js     # 5% commission calculation logic
│   └── utils/
│       ├── jwt.js          # Token signing and verification
│       ├── format.js       # Currency & date formatters
│       └── errors.js       # AppError class & global error handler
├── database/
│   ├── schema.sql          # Full MySQL DDL schema definitions
│   └── seeds.sql           # Default plans & initial admin credentials
├── .env.example            # Environment template
├── package.json
└── README.md
```

---

## ⚙️ Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 3. Database Setup (MySQL)
Run the SQL migration files against your MySQL instance:
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seeds.sql
```
> **Note on Zero-Config Fallback:** If MySQL is not locally running, NexaYield automatically initializes a persistent SQLite database with pre-configured seeds in `database/nexayield.sqlite`, allowing instant local testing without setting up MySQL servers!

### 4. Start the Application
```bash
# Production start
npm start

# Development mode with file watching
npm run dev
```

Visit **`http://localhost:5000`** in your browser.

---

## 🔑 Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@nexayield.com` | `Admin123!` |
| **Investor** | `investor@nexayield.com` | `Investor123!` |

---

## 📈 Compounding & Profit Engine

The yield engine runs automatically on a `node-cron` schedule every 15 minutes (`*/15 * * * *`):
1. Queries all active investments where `next_cycle <= NOW()`.
2. Computes profit: `profit = current_val * (rate / 100)`.
3. If **Compound Mode** is active:
   - `current_val += profit`
   - Yield rolls over directly into the principal for exponential returns.
4. If **Simple Mode** is active:
   - User `balance += profit` (credited directly to liquid spendable balance).
5. Advances cycle timestamp: `next_cycle += 48 hours`.
6. Credits a 5% commission to the referring account on both deposits and profit cycles.
7. Dispatches in-app notification and email confirmation.

Admins can also trigger an immediate payout run via **`POST /api/admin/trigger-profit-engine`** or from the button in the Admin Console.

---

## 🛡️ Security Features

- **JWT Access/Refresh Rotation:** 15-minute access token lifespan, 7-day HttpOnly refresh token.
- **Password Protection:** bcrypt with 12 salt rounds.
- **Strict Rate Limiting:** 10 requests/minute on authentication routes, 100 requests/minute on API routes.
- **SQL Parameterization:** Zero string interpolation across all queries.
- **Input Validation:** Strict Joi schema enforcement on every incoming body payload.
- **HTTP Security Headers:** Powered by Helmet.js with CSP policies.
- **Webhook Signature Verification:** Cryptographic HMAC SHA-512 and custom verification hashes for Flutterwave & Paystack.

---

## 🚀 Production Deployment Checklist

- [x] Set `NODE_ENV=production` in `.env`
- [x] Configure dedicated MySQL database credentials
- [x] Ensure custom 64+ character secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- [x] Set up live Flutterwave & Paystack API keys and configure webhook URLs to point to `https://yourdomain.com/api/deposits/webhook`
- [x] Enable SSL/TLS termination via Cloudflare, Nginx reverse proxy, or Let's Encrypt
- [x] Change default admin password upon initial login

