/**
 * NexaYield - Interactive Compound Earnings Calculator
 */

document.addEventListener('DOMContentLoaded', () => {
  const amountEl = document.getElementById('calc-amount');
  const planEl = document.getElementById('calc-plan');
  const durationEl = document.getElementById('calc-duration');
  const compEl = document.getElementById('calc-compound');
  const durLabel = document.getElementById('calc-dur-label');

  if (!amountEl || !planEl || !durationEl) return;

  function calculate() {
    const principal = Math.max(0, parseFloat(amountEl.value) || 0);
    const rate = (parseFloat(planEl.value) || 3.5) / 100;
    const days = parseInt(durationEl.value) || 30;
    const cycles = Math.floor(days / 2);
    const isCompound = compEl ? compEl.checked : true;

    if (durLabel) {
      durLabel.textContent = `${days} Days (${cycles} cycles)`;
    }

    // Update details panel
    const pDays = document.getElementById('r-days');
    const pPrincipal = document.getElementById('r-principal');
    const pRate = document.getElementById('r-rate');
    const pCycles = document.getElementById('r-cycles');
    const pMode = document.getElementById('r-mode');
    const pProfit = document.getElementById('r-profit');
    const pRoi = document.getElementById('r-roi');
    const pTotal = document.getElementById('r-total');

    if (pDays) pDays.textContent = days + ' Days';
    if (pPrincipal) pPrincipal.textContent = fmtMoney(principal);
    if (pRate) pRate.textContent = `${(rate * 100).toFixed(1)}% / 48 hrs`;
    if (pCycles) pCycles.textContent = `${cycles} cycles`;
    if (pMode) pMode.textContent = isCompound ? 'Compound Growth ∞' : 'Simple Periodic Payout';

    let total = 0;
    if (isCompound) {
      total = principal * Math.pow(1 + rate, cycles);
    } else {
      total = principal + principal * rate * cycles;
    }

    const profit = Math.max(0, total - principal);
    const roi = principal > 0 ? (profit / principal) * 100 : 0;

    if (pProfit) pProfit.textContent = `+${fmtMoney(profit)}`;
    if (pRoi) pRoi.textContent = `${roi.toFixed(1)}%`;
    if (pTotal) pTotal.textContent = fmtMoney(total);
  }

  amountEl.addEventListener('input', calculate);
  planEl.addEventListener('change', calculate);
  durationEl.addEventListener('input', calculate);
  if (compEl) compEl.addEventListener('change', calculate);

  // Run initial calculation
  calculate();
});

