// Shared constants and the API helpers.

export const MAX_CHARS = 2000;

export const CATEGORY_NAMES = {
  safe: 'Not a scam (normal message)',
  kyc_bank: 'Fake bank / KYC',
  lottery_prize: 'Lottery / prize',
  job_offer: 'Fake job / task',
  loan_offer: 'Instant loan',
  threat_impersonation: 'Threat / fake official',
};

export const LABEL_ORDER = ['safe', 'kyc_bank', 'lottery_prize', 'job_offer', 'loan_offer', 'threat_impersonation'];

export const SAMPLES = [
  {
    id: 'kyc',
    label: 'KYC scam',
    text:
      'Dear Customer, aapka SBI YONO account aaj raat 11:30 baje BLOCK ho jayega kyunki aapka PAN/KYC update nahi hai. ' +
      'Turant update karein: sbi-yono-kyc.example/update\nHelp ke liye call karein 98XXXXXX10',
  },
  {
    id: 'job',
    label: 'Fake job offer',
    text:
      'Hello! Main Simran, HR team se. Hamari company me part time work from home job hai, roz ₹2,500–₹6,000 kamaayein. ' +
      'Bas YouTube videos like karne hain. Joining ke liye ₹1,499 registration fee lagegi. Interested ho to WhatsApp karein 70XXXXXX45',
  },
  {
    id: 'otp',
    label: 'Genuine bank OTP',
    text: '482913 is your OTP to log in to HDFC Bank NetBanking. Valid for 5 minutes. Do not share this OTP with anyone, including bank staff. - HDFC Bank',
  },
];

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network' } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  let res;
  try {
    // A sleeping free Render service can take about a minute to wake up.
    res = await fetch(path, { ...options, signal: AbortSignal.timeout(90_000) });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new ApiError('The server took too long to answer. Please try again.', { code: 'timeout' });
    throw new ApiError('Couldn’t reach the server. Check your internet connection and try again.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status === 429 ? 'Too many checks. Please wait a minute and try again.' : 'Something went wrong. Please try again.';
    throw new ApiError(body.error || fallback, { status: res.status, code: body.code || (res.status === 429 ? 'rate_limited' : 'server_error') });
  }
  return body;
}

const postJson = (path, data) =>
  request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

export const analyze = (text) => postJson('/api/analyze', { text });
export const sendFeedback = (data) => postJson('/api/feedback', data);
export const getModelInfo = () => request('/api/model-info');
export const pingHealth = () => fetch('/api/health').catch(() => {});

export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
