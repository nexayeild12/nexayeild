const formatCurrency = (amount, currency = 'USD') => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

const formatDate = (date) => {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const generateReferralCode = (name = 'NEXA') => {
  const clean = name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${clean || 'NX'}${rand}`;
};

const generateTxRef = (prefix = 'TX') => {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
};

const toSqlDatetime = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

module.exports = {
  formatCurrency,
  formatDate,
  generateReferralCode,
  generateTxRef,
  toSqlDatetime
};

