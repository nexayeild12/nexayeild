/**
 * NexaYield - Institutional Deposit Controller
 * Supports: Apple Card / Apple Pay, Bitcoin (BTC), Crypto (USDT TRC20/ERC20), Connect Card
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const amountInput = document.getElementById('deposit-amount');
  const summaryAmount = document.getElementById('summary-amount');
  const summaryFee = document.getElementById('summary-fee');
  const summaryTotal = document.getElementById('summary-total');
  const applePayAmountLabel = document.getElementById('apple-pay-amount-label');
  const cardSubmitLabel = document.getElementById('btn-card-submit-label');
  const btcCalcAmount = document.getElementById('btc-calc-amount');

  // Load user name for cards
  const userJson = localStorage.getItem('nexayield_user');
  let currentUserName = 'INVESTOR NAME';
  if (userJson) {
    try {
      const u = JSON.parse(userJson);
      if (u.full_name) {
        currentUserName = u.full_name.toUpperCase();
        const appleNameEl = document.getElementById('apple-card-holder-name');
        const cardPreviewHolder = document.getElementById('card-preview-holder');
        const cardHolderInput = document.getElementById('card-holder-input');
        if (appleNameEl) appleNameEl.textContent = currentUserName;
        if (cardPreviewHolder) cardPreviewHolder.textContent = currentUserName;
        if (cardHolderInput) cardHolderInput.value = u.full_name;
      }
    } catch (_) {}
  }

  // 1. Amount & Summary Calculations
  const BTC_RATE = 95200; // Reference institutional rate

  function updateCalculations() {
    const val = parseFloat(amountInput?.value) || 0;
    const formatted = fmtMoney(val);

    if (summaryAmount) summaryAmount.textContent = formatted;
    if (summaryFee) summaryFee.textContent = '$0.00 (0% Fee Active)';
    if (summaryTotal) summaryTotal.textContent = formatted;

    if (applePayAmountLabel) applePayAmountLabel.textContent = `Pay ${formatted}`;
    if (cardSubmitLabel) cardSubmitLabel.textContent = `Connect Card & Pay ${formatted}`;

    if (btcCalcAmount) {
      const btc = (val / BTC_RATE).toFixed(8);
      btcCalcAmount.textContent = `${btc} BTC`;
    }
  }

  if (amountInput) {
    amountInput.addEventListener('input', updateCalculations);
  }

  // Preset Amount Buttons
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const amt = btn.getAttribute('data-amount');
      if (amountInput) {
        amountInput.value = amt;
        updateCalculations();
      }
    });
  });

  // Initial calculation
  updateCalculations();

  // 2. Channel Tab Switcher
  const methodRadios = document.querySelectorAll('input[name="payment_method"]');
  const panels = {
    apple_card: document.getElementById('panel-apple_card'),
    btc: document.getElementById('panel-btc'),
    crypto: document.getElementById('panel-crypto'),
    connect_card: document.getElementById('panel-connect_card')
  };

  function switchChannel(channel) {
    Object.keys(panels).forEach(key => {
      const p = panels[key];
      if (p) {
        if (key === channel) {
          p.classList.add('active');
        } else {
          p.classList.remove('active');
        }
      }
    });
  }

  methodRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      switchChannel(e.target.value);
    });
  });

  // ════════════════════════════════════════════════════
  // 3. APPLE CARD & APPLE PAY FLOW
  // ════════════════════════════════════════════════════
  const btnApplePay = document.getElementById('btn-pay-apple-pay');
  const btnToggleAppleManual = document.getElementById('btn-toggle-apple-card-form');
  const appleManualForm = document.getElementById('apple-card-manual-form');

  if (btnToggleAppleManual && appleManualForm) {
    btnToggleAppleManual.addEventListener('click', () => {
      const isHidden = appleManualForm.style.display === 'none';
      appleManualForm.style.display = isHidden ? 'block' : 'none';
      btnToggleAppleManual.innerHTML = isHidden 
        ? '<i data-lucide="x"></i> Hide Virtual Card Form' 
        : '<i data-lucide="credit-card"></i> Use Apple Card Virtual Number';
      if (window.lucide) lucide.createIcons({ root: btnToggleAppleManual });
    });
  }

  // 1-Tap Apple Pay Modal simulation
  if (btnApplePay) {
    btnApplePay.addEventListener('click', async () => {
      const amt = parseFloat(amountInput.value) || 0;
      if (amt < 10) {
        showToast('Minimum deposit amount is $10.00', 'error');
        return;
      }
      showApplePaySheet(amt);
    });
  }

  // Apple Card Manual Form
  if (appleManualForm) {
    appleManualForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amt = parseFloat(amountInput.value) || 0;
      if (amt < 10) {
        showToast('Minimum deposit amount is $10.00', 'error');
        return;
      }
      executeDeposit('apple_card', amt, {
        card_type: 'Apple Card Titanium',
        last4: document.getElementById('apple-card-number-input').value.slice(-4) || '8820'
      });
    });
  }

  // ════════════════════════════════════════════════════
  // 4. BITCOIN (BTC) FLOW
  // ════════════════════════════════════════════════════
  const btnCopyBtc = document.getElementById('btn-copy-btc');
  const btcAddressVal = document.getElementById('btc-address-val');
  const btnConfirmBtc = document.getElementById('btn-confirm-btc');

  if (btnCopyBtc && btcAddressVal) {
    btnCopyBtc.addEventListener('click', () => {
      navigator.clipboard.writeText(btcAddressVal.textContent.trim()).then(() => {
        showToast('Bitcoin address copied to clipboard!', 'success');
      }).catch(() => {
        showToast('Address: ' + btcAddressVal.textContent.trim(), 'info');
      });
    });
  }

  if (btnConfirmBtc) {
    btnConfirmBtc.addEventListener('click', async () => {
      const amt = parseFloat(amountInput.value) || 0;
      if (amt < 10) {
        showToast('Minimum deposit amount is $10.00', 'error');
        return;
      }
      const txid = document.getElementById('btc-txid-input')?.value.trim();
      executeCryptoDeposit('btc', amt, txid, 'Bitcoin Mainnet');
    });
  }

  // ════════════════════════════════════════════════════
  // 5. CRYPTO (USDT / ETH) FLOW
  // ════════════════════════════════════════════════════
  const cryptoTabBtns = document.querySelectorAll('.crypto-tab-btn');
  const cryptoNetTitle = document.getElementById('crypto-net-title');
  const cryptoNetSub = document.getElementById('crypto-net-sub');
  const cryptoNetBadge = document.getElementById('crypto-net-badge');
  const cryptoAddressVal = document.getElementById('crypto-address-val');
  const btnCopyCrypto = document.getElementById('btn-copy-crypto');
  const btnConfirmCrypto = document.getElementById('btn-confirm-crypto');

  const CRYPTO_NETWORKS = {
    trc20: {
      title: 'Tether USDT (TRC-20)',
      sub: 'Zero network fees • Instant Settlement',
      badge: 'TRON NETWORK',
      address: 'TYDzsYUEpvnYmQk4zGP9sWWcTEd36dAtW6'
    },
    erc20: {
      title: 'Tether USDT (ERC-20)',
      sub: 'Standard Ethereum network settlement',
      badge: 'ETHEREUM MAINNET',
      address: '0x71C83647653896cfB038BCE37E550b73FE145789'
    },
    eth: {
      title: 'Ethereum (ETH)',
      sub: 'Direct ETH native transfer',
      badge: 'ETH COIN',
      address: '0x71C83647653896cfB038BCE37E550b73FE145789'
    }
  };

  let activeCryptoNet = 'trc20';

  cryptoTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      cryptoTabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCryptoNet = btn.getAttribute('data-network');
      const net = CRYPTO_NETWORKS[activeCryptoNet];
      if (net) {
        if (cryptoNetTitle) cryptoNetTitle.textContent = net.title;
        if (cryptoNetSub) cryptoNetSub.textContent = net.sub;
        if (cryptoNetBadge) cryptoNetBadge.textContent = net.badge;
        if (cryptoAddressVal) cryptoAddressVal.textContent = net.address;
      }
    });
  });

  if (btnCopyCrypto && cryptoAddressVal) {
    btnCopyCrypto.addEventListener('click', () => {
      navigator.clipboard.writeText(cryptoAddressVal.textContent.trim()).then(() => {
        showToast('Crypto address copied to clipboard!', 'success');
      }).catch(() => {
        showToast('Address: ' + cryptoAddressVal.textContent.trim(), 'info');
      });
    });
  }

  if (btnConfirmCrypto) {
    btnConfirmCrypto.addEventListener('click', async () => {
      const amt = parseFloat(amountInput.value) || 0;
      if (amt < 10) {
        showToast('Minimum deposit amount is $10.00', 'error');
        return;
      }
      const txid = document.getElementById('crypto-txid-input')?.value.trim();
      executeCryptoDeposit('crypto', amt, txid, CRYPTO_NETWORKS[activeCryptoNet]?.title || 'USDT');
    });
  }

  // ════════════════════════════════════════════════════
  // 6. CONNECT CARD FLOW
  // ════════════════════════════════════════════════════
  const cardNumInput = document.getElementById('card-num-input');
  const cardHolderInput = document.getElementById('card-holder-input');
  const cardExpInput = document.getElementById('card-exp-input');
  const cardPreviewNumber = document.getElementById('card-preview-number');
  const cardPreviewHolder = document.getElementById('card-preview-holder');
  const cardPreviewExp = document.getElementById('card-preview-exp');
  const cardPreviewBrand = document.getElementById('card-preview-brand');
  const connectCardForm = document.getElementById('connect-card-form');

  // Format Card Number (adds spaces every 4 digits)
  if (cardNumInput) {
    cardNumInput.addEventListener('input', (e) => {
      let val = e.target.value.replace(/\D/g, '').substring(0, 16);
      let formatted = val.match(/.{1,4}/g)?.join(' ') || val;
      e.target.value = formatted;

      // Update card preview
      if (cardPreviewNumber) {
        cardPreviewNumber.textContent = formatted || '•••• •••• •••• ••••';
      }

      // Brand Detection
      if (cardPreviewBrand) {
        if (val.startsWith('4')) {
          cardPreviewBrand.textContent = 'VISA';
          cardPreviewBrand.style.color = '#FFFFFF';
        } else if (/^5[1-5]/.test(val) || /^2[2-7]/.test(val)) {
          cardPreviewBrand.textContent = 'MASTERCARD';
          cardPreviewBrand.style.color = '#FFFFFF';
        } else if (/^3[47]/.test(val)) {
          cardPreviewBrand.textContent = 'AMEX';
          cardPreviewBrand.style.color = '#FFFFFF';
        } else if (val.startsWith('6011')) {
          cardPreviewBrand.textContent = 'DISCOVER';
          cardPreviewBrand.style.color = '#FFFFFF';
        } else {
          cardPreviewBrand.textContent = 'CARD';
          cardPreviewBrand.style.color = '#FFFFFF';
        }
      }
    });
  }

  // Format Cardholder Name
  if (cardHolderInput) {
    cardHolderInput.addEventListener('input', (e) => {
      if (cardPreviewHolder) {
        cardPreviewHolder.textContent = (e.target.value.trim() || currentUserName).toUpperCase();
      }
    });
  }

  // Format Expiry (MM/YY)
  if (cardExpInput) {
    cardExpInput.addEventListener('input', (e) => {
      let val = e.target.value.replace(/\D/g, '').substring(0, 4);
      if (val.length >= 3) {
        e.target.value = val.substring(0, 2) + '/' + val.substring(2);
      } else {
        e.target.value = val;
      }
      if (cardPreviewExp) {
        cardPreviewExp.textContent = e.target.value || 'MM/YY';
      }
    });
  }

  // Connect Card Form Submit
  if (connectCardForm) {
    connectCardForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amt = parseFloat(amountInput.value) || 0;
      if (amt < 10) {
        showToast('Minimum deposit amount is $10.00', 'error');
        return;
      }

      const cardNum = cardNumInput.value.replace(/\s+/g, '');
      if (cardNum.length < 15) {
        showToast('Please enter a valid card number', 'error');
        return;
      }

      show3DSecureModal(amt, cardPreviewBrand?.textContent || 'VISA', cardNum.slice(-4));
    });
  }
});

/**
 * Executes a deposit initiation and registers it for admin confirmation
 */
async function executeDeposit(method, amount, paymentDetails = {}) {
  try {
    showToast('Submitting transaction to clearing desk...', 'info');
    const res = await apiFetch('/api/deposits/initiate', {
      method: 'POST',
      body: JSON.stringify({
        amount,
        currency: 'USD',
        method,
        payment_details: paymentDetails
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Deposit initiation failed');

    const txRef = data.data?.txRef;
    showPendingAdminModal(amount, method, txRef, paymentDetails);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * Handles Crypto / BTC On-Chain Deposit Submission for Admin Audit
 */
async function executeCryptoDeposit(method, amount, txid, networkName) {
  const btn = method === 'btc' ? document.getElementById('btn-confirm-btc') : document.getElementById('btn-confirm-crypto');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i data-lucide="refresh-cw" class="spin"></i> Submitting to Audit Queue...';
    if (window.lucide) lucide.createIcons({ root: btn });
  }

  try {
    const finalTxid = txid || ('0x' + Array.from({length:64}, () => Math.floor(Math.random()*16).toString(16)).join(''));
    const res = await apiFetch('/api/deposits/initiate', {
      method: 'POST',
      body: JSON.stringify({
        amount,
        currency: 'USD',
        method,
        payment_details: { txid: finalTxid, network: networkName }
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Deposit initiation failed');

    const txRef = data.data?.txRef;
    showPendingAdminModal(amount, method.toUpperCase(), txRef, { txid: finalTxid, network: networkName });
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="check-circle"></i> <span>I Have Sent ${method === 'btc' ? 'Bitcoin' : 'USDT'} — Submit for Review</span>`;
      if (window.lucide) lucide.createIcons({ root: btn });
    }
  }
}

/**
 * Sleek Institutional Modal: Deposit Queued for Admin Confirmation
 */
function showPendingAdminModal(amount, channel, txRef, details = {}) {
  let modal = document.getElementById('deposit-pending-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'deposit-pending-modal';
    modal.className = 'modal-overlay active';
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }

  const proof = details.txid ? `TXID: ${details.txid.substring(0, 18)}…` : (details.auth_code || details.last4 ? `Card ending in ••${details.last4}` : 'Registered');

  modal.innerHTML = `
    <div class="modal card-accent-top" style="max-width: 480px; text-align: center; padding: 2.25rem;">
      <div style="width: 64px; height: 64px; border-radius: 50%; background: #141414; border: 2px solid #FFFFFF; color: #FFFFFF; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.25rem;">
        <i data-lucide="clock" style="width: 34px; height: 34px;"></i>
      </div>

      <h3 style="font-size: 1.45rem; font-weight: 800; color: #FFFFFF; margin-bottom: 0.5rem;">Deposit Awaiting Admin Review</h3>
      <p style="font-size: 0.9rem; color: var(--muted); margin-bottom: 1.5rem; line-height: 1.5;">
        Your deposit of <strong style="color: #FFFFFF;">$${Number(amount).toFixed(2)}</strong> via <strong style="color: #FFFFFF;">${channel.replace(/_/g, ' ').toUpperCase()}</strong> has been submitted. Platform Administration will audit the transaction and credit your balance.
      </p>

      <div style="background: var(--surface2); border: 1px solid var(--border); border-radius: var(--r-md); padding: 1.25rem; text-align: left; margin-bottom: 1.5rem; font-size: 0.85rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; color: var(--muted);">
          <span>Reference ID:</span>
          <span style="font-family: monospace; color: #FFF; font-weight: 600;">${txRef}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; color: var(--muted);">
          <span>Payment Proof:</span>
          <span style="font-family: monospace; color: var(--accent); max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${proof}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; color: var(--muted);">
          <span>Current Status:</span>
          <span class="badge badge-warning" style="font-weight: 700;">AWAITING AUDIT</span>
        </div>
        <div style="display: flex; justify-content: space-between; color: var(--muted); border-top: 1px solid var(--border); padding-top: 0.5rem; margin-top: 0.5rem;">
          <span>Estimated Confirmation:</span>
          <span style="color: #FFF; font-weight: 600;">Within 5–15 Minutes</span>
        </div>
      </div>

      <div style="display: flex; gap: 0.75rem; flex-direction: column;">
        <a href="/transactions.html" class="btn btn-outline btn-md btn-full">
          <i data-lucide="receipt"></i>
          <span>Track in Transactions Ledger</span>
        </a>
        <a href="/dashboard.html" class="btn btn-primary btn-md btn-full">
          <i data-lucide="layout-dashboard"></i>
          <span>Return to Dashboard</span>
        </a>
      </div>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: modal });
}

/**
 * Apple Pay Sheet Biometric Modal
 */
function showApplePaySheet(amount) {
  let modal = document.getElementById('apple-pay-sheet-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'apple-pay-sheet-modal';
    modal.className = 'modal-overlay active';
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }

  modal.innerHTML = `
    <div class="modal card-accent-top" style="max-width: 440px; background: #0A0A0A; border: 1px solid #333333; text-align: center; padding: 2rem;">
      <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">Pay</div>
      <div style="font-size: 0.95rem; font-weight: 700; color: #FFFFFF; margin-bottom: 0.25rem;">NexaYield Institutional Liquidity</div>
      <div style="font-size: 0.8rem; color: #888888; margin-bottom: 1.5rem;">Touch ID / Double Click Side Button to Pay</div>

      <div style="background: #141414; border: 1px solid #262626; border-radius: 12px; padding: 1.25rem; text-align: left; margin-bottom: 1.5rem;">
        <div style="display: flex; justify-content: space-between; font-size: 0.85rem; color: #888; margin-bottom: 0.5rem;">
          <span>CARD:</span>
          <span style="color: #FFF; font-weight: 600;">Apple Card (•••• 8820)</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.85rem; color: #888; margin-bottom: 0.5rem;">
          <span>CASH BACK:</span>
          <span style="color: #30D158; font-weight: 700;">+3% Daily Cash ($${(amount * 0.03).toFixed(2)})</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 1.2rem; font-weight: 800; border-top: 1px solid #262626; padding-top: 0.75rem; margin-top: 0.5rem;">
          <span>TOTAL:</span>
          <span style="color: #FFF;">$${Number(amount).toFixed(2)}</span>
        </div>
      </div>

      <!-- Biometric Scanner Animation -->
      <div id="ap-biometric-zone" style="margin: 1.5rem auto; width: 68px; height: 68px; border-radius: 50%; border: 2px dashed #FFF; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.3s;">
        <i data-lucide="smartphone" style="width: 32px; height: 32px; color: #FFF;"></i>
      </div>
      <div style="font-size: 0.8rem; color: #A3A3A3; margin-bottom: 1.5rem;">Click icon to simulate biometric authentication</div>

      <div style="display: flex; gap: 0.75rem;">
        <button type="button" class="btn btn-outline btn-md btn-full" id="ap-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-primary btn-md btn-full" id="ap-confirm-btn">Confirm Payment</button>
      </div>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: modal });

  const close = () => {
    modal.classList.remove('active');
    modal.remove();
  };

  document.getElementById('ap-cancel-btn')?.addEventListener('click', close);

  const confirmAuth = async () => {
    const confirmBtn = document.getElementById('ap-confirm-btn');
    const bioZone = document.getElementById('ap-biometric-zone');
    if (confirmBtn) confirmBtn.disabled = true;
    if (bioZone) {
      bioZone.style.borderColor = '#30D158';
      bioZone.innerHTML = '<i data-lucide="check" style="width:36px; height:36px; color:#30D158;"></i>';
      if (window.lucide) lucide.createIcons({ root: bioZone });
    }

    setTimeout(async () => {
      close();
      await executeDeposit('apple_card', amount, {
        card_type: 'Apple Card Titanium Pay',
        auth_code: 'AP-TOKEN-' + Date.now()
      });
    }, 600);
  };

  document.getElementById('ap-confirm-btn')?.addEventListener('click', confirmAuth);
  document.getElementById('ap-biometric-zone')?.addEventListener('click', confirmAuth);
}

/**
 * 3D-Secure 2.0 Bank Verification Modal for Connected Cards
 */
function show3DSecureModal(amount, brand, last4) {
  let modal = document.getElementById('card-3ds-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'card-3ds-modal';
    modal.className = 'modal-overlay active';
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }

  modal.innerHTML = `
    <div class="modal card-accent-top" style="max-width: 440px; background: #0A0A0A; border: 1px solid #333333; padding: 2rem;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
        <div style="font-weight: 800; font-size: 1.2rem; color: #FFF;">3D Secure 2.0 Verification</div>
        <span class="badge badge-accent">${brand} Protect</span>
      </div>

      <p style="font-size: 0.85rem; color: var(--muted); margin-bottom: 1.25rem;">
        To authorize your institutional deposit of <strong>$${Number(amount).toFixed(2)}</strong> on card ending in <strong>•••• ${last4}</strong>, enter the 6-digit one-time passcode sent to your registered mobile number:
      </p>

      <div style="margin-bottom: 1.5rem;">
        <label style="font-size: 0.78rem; text-transform: uppercase; color: var(--muted); font-weight: 700; margin-bottom: 0.4rem; display: block;">One-Time Passcode (OTP)</label>
        <input type="text" id="otp-input" class="input" value="842916" maxlength="6" style="font-family: 'JetBrains Mono', monospace; font-size: 1.4rem; letter-spacing: 0.3em; text-align: center; font-weight: 700;" autofocus>
        <div style="font-size: 0.75rem; color: #30D158; margin-top: 0.35rem; text-align: center;">Sample OTP pre-filled for test settlement</div>
      </div>

      <div style="display: flex; gap: 0.75rem;">
        <button type="button" class="btn btn-outline btn-md btn-full" id="otp-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-primary btn-md btn-full" id="otp-submit-btn">Authorize &amp; Pay</button>
      </div>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: modal });

  const close = () => {
    modal.classList.remove('active');
    modal.remove();
  };

  document.getElementById('otp-cancel-btn')?.addEventListener('click', close);
  document.getElementById('otp-submit-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('otp-submit-btn');
    btn.disabled = true;
    btn.innerHTML = 'Verifying Passcode...';
    setTimeout(async () => {
      close();
      await executeDeposit('connect_card', amount, {
        card_brand: brand,
        last4,
        auth_code: '3DS-AUTH-' + Date.now()
      });
    }, 500);
  });
}

/**
 * Success Confirmation Modal with Instant Balance Feedback
 */
function showSuccessModal(amount, channel, txRef) {
  let modal = document.getElementById('deposit-success-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'deposit-success-modal';
    modal.className = 'modal-overlay active';
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }

  modal.innerHTML = `
    <div class="modal card-accent-top" style="max-width: 440px; text-align: center; padding: 2.25rem;">
      <div style="width: 64px; height: 64px; border-radius: 50%; background: #141414; border: 2px solid #30D158; color: #30D158; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.25rem;">
        <i data-lucide="check" style="width: 36px; height: 36px;"></i>
      </div>

      <h3 style="font-size: 1.45rem; font-weight: 800; color: #FFFFFF; margin-bottom: 0.5rem;">Deposit Confirmed!</h3>
      <p style="font-size: 0.9rem; color: var(--muted); margin-bottom: 1.5rem;">
        Your deposit of <strong style="color: #FFFFFF;">$${Number(amount).toFixed(2)}</strong> via <strong style="color: #FFFFFF;">${channel.toUpperCase()}</strong> has been settled and credited to your available balance.
      </p>

      <div style="background: var(--surface2); border: 1px solid var(--border); border-radius: var(--r-md); padding: 1rem; text-align: left; margin-bottom: 1.5rem; font-size: 0.85rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.4rem; color: var(--muted);">
          <span>Reference ID:</span>
          <span style="font-family: monospace; color: #FFF;">${txRef}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.4rem; color: var(--muted);">
          <span>Settlement Status:</span>
          <span style="color: #30D158; font-weight: 700;">CONFIRMED (INSTANT)</span>
        </div>
        <div style="display: flex; justify-content: space-between; color: var(--muted);">
          <span>Availability:</span>
          <span style="color: #FFF;">Immediate for All Yield Plans</span>
        </div>
      </div>

      <button type="button" class="btn btn-primary btn-lg btn-full" id="btn-go-dashboard">
        <i data-lucide="layout-dashboard"></i>
        <span>Return to Dashboard</span>
      </button>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: modal });

  document.getElementById('btn-go-dashboard')?.addEventListener('click', () => {
    window.location.href = '/dashboard.html';
  });
}
