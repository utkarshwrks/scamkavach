// Every tunable number in one place.

export const LABELS = ['safe', 'kyc_bank', 'lottery_prize', 'job_offer', 'loan_offer', 'threat_impersonation'];

// scamProbability = 1 - P(safe)
export const THRESHOLDS = {
  scam: 0.7, // >= 0.70  -> "scam"
  suspicious: 0.4, // >= 0.40 -> "suspicious", below -> "clear"
};

// Fewer tokens than this (or no token the model knows) -> "uncertain".
export const MIN_TOKENS = 3;

export const HIGHLIGHT = {
  maxWords: 6, // flag at most this many distinct words
  minFractionOfTop: 0.15, // drop words scoring below 15% of the top word
};

export const MAX_TEXT_CHARS = 2000;

export const RATE_LIMIT = { windowMs: 60_000, maxAnalyzePerWindow: 30 };

export const LLM_DEFAULTS = {
  baseUrl: 'https://api.groq.com/openai/v1',
  model: 'openai/gpt-oss-120b',
  timeoutMs: 8000,
  maxTokens: 800, // some models spend tokens reasoning before they answer
};

export function llmConfig() {
  return {
    baseUrl: (process.env.LLM_BASE_URL || LLM_DEFAULTS.baseUrl).replace(/\/+$/, ''),
    model: process.env.LLM_MODEL || LLM_DEFAULTS.model,
    apiKey: process.env.LLM_API_KEY || '',
    timeoutMs: LLM_DEFAULTS.timeoutMs,
    maxTokens: LLM_DEFAULTS.maxTokens,
  };
}
