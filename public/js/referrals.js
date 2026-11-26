/**
 * NexaYield - Referrals Module
 */

document.addEventListener('DOMContentLoaded', async () => {
  await loadReferralData();
  setupCopyButtons();
});

async function loadReferralData() {
  try {
    const res = await apiFetch('/api/referrals');
    if (!res.ok) throw new Error('Failed to load referral stats');
    const { data } = await res.json();

    const codeEl = document.getElementById('ref-code-display');
    const linkEl = document.getElementById('ref-link-input');
    const countEl = document.getElementById('ref-total-count');
    const commEl = document.getElementById('ref-total-earned');
    const rateEl = document.getElementById('ref-commission-rate');

    if (codeEl) codeEl.textContent = data.referral_code;
    if (linkEl) linkEl.value = data.referral_link;
    if (countEl) countEl.textContent = data.total_referrals;
    if (commEl) commEl.textContent = fmtMoney(data.total_commission);
    if (rateEl) rateEl.textContent = `${data.commission_rate}% Direct Payout`;

    // Render referrals table
    const refTbody = document.getElementById('referrals-list-tbody');
    if (refTbody) {
      if (!data.referrals || data.referrals.length === 0) {
        refTbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding: 2rem;">No referred users yet. Share your link above to begin earning 5% lifetime commissions!</td></tr>`;
      } else {
        refTbody.innerHTML = data.referrals.map(r => `
          <tr>
            <td style="font-weight: 600;">${r.full_name}</td>
            <td style="color: var(--muted);">${r.email}</td>
            <td><span class="badge badge-${r.kyc_status}">${r.kyc_status}</span></td>
            <td style="color: var(--muted); font-size: 0.85rem;">${fmtDate(r.created_at)}</td>
          </tr>
        `).join('');
      }
    }

    // Render commissions log
    const commTbody = document.getElementById('commissions-list-tbody');
    if (commTbody) {
      if (!data.commissions || data.commissions.length === 0) {
        commTbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding: 2rem;">No commissions credited yet.</td></tr>`;
      } else {
        commTbody.innerHTML = data.commissions.map(c => `
          <tr>
            <td style="font-weight: 600;">${c.referee_name}</td>
            <td><span style="text-transform: capitalize; color: var(--accent2);">${c.source}</span></td>
            <td style="font-family: var(--font-display); font-weight: 700; color: var(--accent);">+${fmtMoney(c.amount)}</td>
            <td style="color: var(--muted); font-size: 0.85rem;">${fmtDate(c.created_at)}</td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Referrals load error:', err);
  }
}

function setupCopyButtons() {
  const copyBtn = document.getElementById('btn-copy-ref-link');
  const linkInput = document.getElementById('ref-link-input');

  if (copyBtn && linkInput) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(linkInput.value).then(() => {
        showToast('Referral link copied to clipboard!', 'success');
      }).catch(() => {
        linkInput.select();
        document.execCommand('copy');
        showToast('Referral link copied!', 'success');
      });
    });
  }
}

