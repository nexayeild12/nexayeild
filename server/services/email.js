const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function isDummySmtpPass(pass) {
  return !pass || pass === 'test_resend_api_key' || pass.includes('test_') || pass.includes('demo');
}

function getSmtpConfig(customConfig = null) {
  const host = customConfig?.host || process.env.SMTP_HOST || env.SMTP_HOST || 'smtp.resend.com';
  const port = Number(customConfig?.port || process.env.SMTP_PORT || env.SMTP_PORT) || 465;
  const user = customConfig?.user || process.env.SMTP_USER || env.SMTP_USER || '';
  const pass = customConfig?.pass || process.env.SMTP_PASS || env.SMTP_PASS || '';
  const from = customConfig?.from || process.env.EMAIL_FROM || env.EMAIL_FROM || 'noreply@nexayield.com';
  const service = customConfig?.service || process.env.SMTP_SERVICE || env.SMTP_SERVICE || (host && host.includes('gmail') ? 'gmail' : undefined);
  return { host, port, user, pass, from, service };
}

function initTransporter(customConfig = null) {
  const { host, port, user, pass, service } = getSmtpConfig(customConfig);

  if (!user || isDummySmtpPass(pass)) {
    transporter = null;
    return null;
  }

  try {
    if (service === 'gmail') {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
        tls: { rejectUnauthorized: false },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
    } else {
      transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        tls: { rejectUnauthorized: false },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
    }
    return transporter;
  } catch (err) {
    console.warn('[Nodemailer Init Warning]', err.message);
    transporter = null;
    return null;
  }
}

// Initial initialization
initTransporter();

const getSmtpStatus = () => {
  const { host, port, user, pass, from } = getSmtpConfig();
  const isConfigured = Boolean(user && !isDummySmtpPass(pass));

  return {
    configured: isConfigured,
    mode: isConfigured ? 'live' : 'simulation',
    host,
    port,
    user: user ? `${user.substring(0, 3)}***@${user.split('@')[1] || 'domain'}` : 'Not set',
    from,
    hasTransporter: Boolean(transporter)
  };
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (!to) return;

  // Always create a FRESH transporter for every email call in serverless.
  // Never reuse a module-level singleton — Vercel cold-starts destroy the connection.
  const cfg = getSmtpConfig();

  if (!cfg.user || isDummySmtpPass(cfg.pass)) {
    console.log(`[Email Simulated] To: ${to} | Subject: "${subject}"`);
    return {
      messageId: 'simulated-' + Date.now(),
      simulated: true,
      info: 'Email processed in simulation mode (set real SMTP credentials in .env to deliver to inboxes)'
    };
  }

  const mailOptions = {
    from: `"NexaYield" <${cfg.from}>`,
    to,
    subject,
    text: text || html.replace(/<[^>]*>?/gm, ''),
    html
  };

  // Helper: build a fresh transporter and send
  const tryWithFreshTransporter = async () => {
    let t;
    if (cfg.service === 'gmail') {
      t = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: cfg.user, pass: cfg.pass },
        tls: { rejectUnauthorized: false },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000
      });
    } else {
      t = nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.port === 465,
        auth: { user: cfg.user, pass: cfg.pass },
        tls: { rejectUnauthorized: false },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000
      });
    }
    return t.sendMail(mailOptions);
  };

  try {
    const info = await tryWithFreshTransporter();
    console.log(`[Email Sent] MessageID: ${info.messageId} to ${to}`);
    return info;
  } catch (error) {
    console.warn(`[Email Warning] First attempt failed for ${to}: ${error.message}`);
    // Retry once more with a fresh transporter (handles transient SMTP issues)
    try {
      const info = await tryWithFreshTransporter();
      console.log(`[Email Retry Success] MessageID: ${info.messageId} to ${to}`);
      return info;
    } catch (retryErr) {
      console.warn(`[Email Retry Failed] ${retryErr.message}`);
      return { error: retryErr.message, failed: true };
    }
  }
};

const testSmtpConnection = async (testRecipient) => {
  const status = getSmtpStatus();
  if (!status.configured) {
    return {
      success: false,
      mode: 'simulation',
      message: 'SMTP is currently in simulation mode because dummy credentials (test_resend_api_key) are set in .env. Configure real SMTP credentials (e.g. Gmail App Password or Resend API key) to send live emails.'
    };
  }

  if (!transporter) {
    initTransporter();
  }

  if (!transporter) {
    return {
      success: false,
      mode: 'simulation',
      message: 'Nodemailer transporter could not be created with current credentials.'
    };
  }

  try {
    // 1. Verify connection
    await transporter.verify();

    // 2. Send test email if recipient provided
    if (testRecipient) {
      const cfg = getSmtpConfig();
      const info = await transporter.sendMail({
        from: `"NexaYield System Test" <${cfg.from}>`,
        to: testRecipient,
        subject: 'NexaYield — Nodemailer SMTP Test Successful',
        html: `
          <div style="font-family:'Segoe UI',sans-serif; background:#000; color:#fff; padding:30px; border-radius:10px; border:1px solid #333; max-width:560px; margin:0 auto;">
            <h2 style="color:#30D158; margin-top:0;">✅ Nodemailer is Working!</h2>
            <p style="color:#A3A3A3;">Your NexaYield SMTP mail server successfully dispatched this message to your inbox.</p>
            <div style="background:#111; padding:15px; border-radius:6px; border:1px solid #222; margin:20px 0; font-family:monospace; font-size:13px; color:#E5E5E5;">
              <div>Host: ${cfg.host}</div>
              <div>Port: ${cfg.port}</div>
              <div>Sender: ${cfg.from}</div>
              <div>Timestamp: ${new Date().toISOString()}</div>
            </div>
            <p style="color:#737373; font-size:12px;">Institutional Protocol Automated Test.</p>
          </div>
        `
      });
      return {
        success: true,
        message: `Live test email successfully delivered to ${testRecipient}!`,
        messageId: info.messageId
      };
    }

    return {
      success: true,
      message: 'SMTP connection verified successfully with mail server!'
    };
  } catch (err) {
    return {
      success: false,
      error: err.message,
      suggestion: err.message.includes('535') 
        ? 'Authentication failed: Verify your username and password. For Gmail, make sure you are using a 16-character Google App Password (not your regular Gmail password).' 
        : err.message.includes('ETIMEDOUT') || err.message.includes('ENOTFOUND')
        ? 'Connection timed out or host not found: Check your SMTP host and port (465 for SSL, 587 for TLS).'
        : `SMTP error: ${err.message}`
    };
  }
};

const sendWelcomeEmail = async (user) => {
  return sendEmail({
    to: user.email,
    subject: 'Welcome to NexaYield — Your Automated Wealth Journey Begins',
    html: `
      <div style="font-family:'Segoe UI',sans-serif; background:#060D1F; color:#E8EDF8; padding:30px; border-radius:12px;">
        <h2 style="color:#00E5C8; margin-top:0;">Welcome to NexaYield, ${user.full_name}!</h2>
        <p style="color:#A3B4D2;">Your account is ready. With NexaYield, your capital compounds automatically every 48 hours.</p>
        <div style="background:#0C1A36; padding:18px; border-radius:8px; margin:20px 0; border:1px solid #1A2D54;">
          <p style="margin:0; font-size:14px; color:#6B7FA3;">Your Unique Referral Code:</p>
          <p style="margin:5px 0 0 0; font-size:20px; font-weight:bold; color:#00E5C8;">${user.referral_code}</p>
        </div>
        <p style="color:#A3B4D2;">Start by depositing funds and selecting your preferred investment plan.</p>
        <a href="${process.env.APP_URL || env.APP_URL || 'https://nexayeild-six.vercel.app'}/dashboard" style="display:inline-block; background:#00E5C8; color:#060D1F; font-weight:600; padding:12px 24px; text-decoration:none; border-radius:6px; margin-top:10px;">Go to Dashboard</a>
      </div>
    `
  });
};

const sendProfitCreditEmail = async (user, profit, currentVal) => {
  return sendEmail({
    to: user.email,
    subject: 'Profit Credited: +$' + Number(profit).toFixed(2) + ' (48hr Cycle)',
    html: `
      <div style="font-family:'Segoe UI',sans-serif; background:#060D1F; color:#E8EDF8; padding:30px; border-radius:12px;">
        <h2 style="color:#00E5C8; margin-top:0;">Cycle Complete — Profit Credited!</h2>
        <p style="color:#A3B4D2;">Hello ${user.full_name}, your bi-daily cycle has completed successfully.</p>
        <div style="background:#0C1A36; padding:20px; border-radius:8px; margin:20px 0; border:1px solid #1A2D54;">
          <p style="margin:0; color:#6B7FA3;">Profit Added:</p>
          <h1 style="color:#00E5C8; margin:5px 0 15px 0;">+$${Number(profit).toFixed(2)}</h1>
          <p style="margin:0; color:#6B7FA3;">Updated Investment Balance:</p>
          <p style="margin:5px 0 0 0; font-size:18px; font-weight:bold; color:#E8EDF8;">$${Number(currentVal).toFixed(2)}</p>
        </div>
        <p style="color:#6B7FA3; font-size:12px;">Next cycle calculation starts immediately. Thank you for investing with NexaYield.</p>
      </div>
    `
  });
};

const sendDepositConfirmedEmail = async (user, amount, txRef) => {
  return sendEmail({
    to: user.email,
    subject: 'Deposit Confirmed: $' + Number(amount).toFixed(2),
    html: `
      <div style="font-family:'Segoe UI',sans-serif; background:#060D1F; color:#E8EDF8; padding:30px; border-radius:12px;">
        <h2 style="color:#00D68F; margin-top:0;">Deposit Confirmed</h2>
        <p style="color:#A3B4D2;">Hello ${user.full_name}, your deposit of <strong>$${Number(amount).toFixed(2)}</strong> has been credited to your balance.</p>
        <p style="color:#6B7FA3;">Reference: ${txRef}</p>
        <a href="${process.env.APP_URL || env.APP_URL || 'https://nexayeild-six.vercel.app'}/dashboard" style="display:inline-block; background:#00E5C8; color:#060D1F; font-weight:600; padding:10px 20px; text-decoration:none; border-radius:6px; margin-top:10px;">View Balance</a>
      </div>
    `
  });
};

const sendWithdrawalStatusEmail = async (user, amount, status, note = '') => {
  return sendEmail({
    to: user.email,
    subject: `Withdrawal ${status.toUpperCase()}: $${Number(amount).toFixed(2)}`,
    html: `
      <div style="font-family:'Segoe UI',sans-serif; background:#060D1F; color:#E8EDF8; padding:30px; border-radius:12px;">
        <h2 style="color:${status === 'paid' ? '#00D68F' : status === 'rejected' ? '#FF5F7E' : '#FFB340'}; margin-top:0;">
          Withdrawal Request ${status.toUpperCase()}
        </h2>
        <p style="color:#A3B4D2;">Hello ${user.full_name}, your withdrawal request for <strong>$${Number(amount).toFixed(2)}</strong> is now marked as <strong>${status}</strong>.</p>
        ${note ? `<p style="color:#6B7FA3; font-style:italic;">Note: ${note}</p>` : ''}
      </div>
    `
  });
};

const sendAdminProvisionedUserEmail = async ({ user, rawPassword, plan, initialDeposit, investment }) => {
  const portalUrl = `${process.env.APP_URL || env.APP_URL || 'https://nexayeild-six.vercel.app'}/login`;
  const nextCycleDisplay = investment?.next_cycle
    ? new Date(
        typeof investment.next_cycle === 'string' && !investment.next_cycle.includes('T')
          ? investment.next_cycle.replace(' ', 'T') + 'Z'
          : investment.next_cycle
      ).toUTCString()
    : '';
  const planSection = plan ? `
    <div style="background:#0F172A; border:1px solid #334155; border-radius:8px; padding:20px; margin:20px 0;">
      <div style="font-size:12px; text-transform:uppercase; letter-spacing:1px; color:#94A3B8; margin-bottom:8px;">Subscribed Investment Plan</div>
      <div style="font-size:20px; font-weight:700; color:#FFFFFF; margin-bottom:12px;">${plan.name}</div>
      <table style="width:100%; border-collapse:collapse; font-size:14px;">
        <tr>
          <td style="padding:6px 0; color:#94A3B8;">Allocated Capital:</td>
          <td style="padding:6px 0; font-weight:600; color:#FFFFFF; text-align:right;">$${Number(investment?.principal || initialDeposit || 0).toLocaleString(undefined, {minimumFractionDigits: 2})} USD</td>
        </tr>
        <tr>
          <td style="padding:6px 0; color:#94A3B8;">Cycle Yield Rate:</td>
          <td style="padding:6px 0; font-weight:600; color:#10B981; text-align:right;">+${Number(plan.rate).toFixed(2)}% every ${plan.cycle_hours || 48} hours</td>
        </tr>
        <tr>
          <td style="padding:6px 0; color:#94A3B8;">Cycle Status:</td>
          <td style="padding:6px 0; font-weight:600; color:#10B981; text-align:right;">Active & Compounding</td>
        </tr>
        ${nextCycleDisplay ? `
        <tr>
          <td style="padding:6px 0; color:#94A3B8;">First Payout Date:</td>
          <td style="padding:6px 0; font-weight:600; color:#FFFFFF; text-align:right;">${nextCycleDisplay}</td>
        </tr>` : ''}
      </table>
    </div>
  ` : (initialDeposit > 0 ? `
    <div style="background:#0F172A; border:1px solid #334155; border-radius:8px; padding:18px; margin:20px 0;">
      <div style="font-size:12px; text-transform:uppercase; color:#94A3B8;">Funded Wallet Balance</div>
      <div style="font-size:22px; font-weight:700; color:#FFFFFF; margin-top:4px;">$${Number(initialDeposit).toLocaleString(undefined, {minimumFractionDigits: 2})} USD</div>
    </div>
  ` : '');

  return sendEmail({
    to: user.email,
    subject: `Congratulations! Your NexaYield Account & ${plan ? `${plan.name} Plan` : 'Payment'} Are Confirmed`,
    html: `
      <div style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#000000; color:#E2E8F0; padding:36px; border-radius:12px; max-width:600px; margin:0 auto; border:1px solid #1E293B;">
        <div style="border-bottom:1px solid #1E293B; padding-bottom:18px; margin-bottom:24px; display:flex; justify-content:space-between; align-items:center;">
          <h2 style="margin:0; font-size:22px; font-weight:800; color:#FFFFFF; letter-spacing:-0.5px;">Nexa<span style="color:#94A3B8;">Yield</span></h2>
          <span style="font-size:11px; text-transform:uppercase; letter-spacing:1.5px; color:#10B981; background:#0F172A; padding:4px 10px; border-radius:4px; border:1px solid #1E293B;">Account & Payment Confirmed</span>
        </div>

        <h3 style="color:#FFFFFF; font-size:20px; margin-top:0;">🎉 Congratulations, ${user.full_name}!</h3>
        <p style="color:#CBD5E1; font-size:14px; line-height:1.6;">
          Congratulations on successfully creating your <strong style="color:#FFFFFF;">NexaYield</strong> investor account!
          ${initialDeposit > 0 ? `Your payment of <strong style="color:#10B981;">$${Number(initialDeposit).toLocaleString(undefined, {minimumFractionDigits: 2})} USD</strong> has been confirmed and credited.` : 'Your account is now active and ready.'}
          ${plan ? ` You are officially enrolled in the <strong style="color:#FFFFFF;">${plan.name}</strong> investment plan.` : ''}
        </p>

        ${planSection}

        <!-- Credentials Box -->
        <div style="background:#090D16; border:1px solid #1E293B; border-radius:8px; padding:20px; margin:20px 0;">
          <div style="font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:1px; color:#38BDF8; margin-bottom:12px;">Your Account Login Credentials</div>
          
          <table style="width:100%; border-collapse:collapse; font-size:14px;">
            <tr>
              <td style="padding:6px 0; color:#64748B;">Login URL:</td>
              <td style="padding:6px 0; color:#FFFFFF; text-align:right;"><a href="${portalUrl}" style="color:#38BDF8; text-decoration:none;">${portalUrl}</a></td>
            </tr>
            <tr>
              <td style="padding:6px 0; color:#64748B;">Email:</td>
              <td style="padding:6px 0; font-weight:600; color:#FFFFFF; text-align:right;">${user.email}</td>
            </tr>
            <tr>
              <td style="padding:6px 0; color:#64748B;">Temporary Password:</td>
              <td style="padding:6px 0; font-family:monospace; font-weight:700; color:#FFFFFF; background:#020617; padding:4px 8px; border-radius:4px; text-align:right; display:inline-block; border:1px solid #334155;">${rawPassword}</td>
            </tr>
            <tr>
              <td style="padding:6px 0; color:#64748B;">Referral Code:</td>
              <td style="padding:6px 0; font-family:monospace; font-weight:600; color:#94A3B8; text-align:right;">${user.referral_code}</td>
            </tr>
          </table>
        </div>

        <div style="margin-top:28px; text-align:center;">
          <a href="${portalUrl}" style="display:inline-block; background:#FFFFFF; color:#000000; font-weight:700; font-size:14px; padding:14px 32px; text-decoration:none; border-radius:6px; letter-spacing:0.5px;">Sign In to Investor Portal &rarr;</a>
        </div>

        <div style="margin-top:32px; border-top:1px solid #1E293B; padding-top:18px; font-size:12px; color:#64748B; line-height:1.6;">
          <strong>Security Notice:</strong> Keep your credentials confidential. You can update your password at any time in your Profile settings. If you did not request this account, please notify institutional security immediately.
        </div>
      </div>
    `
  });
};

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendProfitCreditEmail,
  sendDepositConfirmedEmail,
  sendWithdrawalStatusEmail,
  sendAdminProvisionedUserEmail,
  getSmtpStatus,
  testSmtpConnection,
  initTransporter
};

