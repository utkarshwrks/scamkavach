// Turns classifier output into what the app shows: verdict, category and highlighted segments.
import { HIGHLIGHT, MIN_TOKENS, THRESHOLDS } from './config.js';
import { predictProba, vectorize } from './classifier.js';
import { tokenizeWithOffsets } from './tokenizer.js';

export function decideVerdict({ scamProbability, tokenCount, knownFeatures }) {
  // The model has learned nothing about very short or entirely unfamiliar messages,
  // so it must not call them "clear".
  if (tokenCount < MIN_TOKENS || knownFeatures === 0) return 'uncertain';
  if (scamProbability >= THRESHOLDS.scam) return 'scam';
  if (scamProbability >= THRESHOLDS.suspicious) return 'suspicious';
  return 'clear';
}

/**
 * Which words pushed the message towards category c rather than "safe"?
 * A feature's contribution = tfidf value x (weight for c - weight for safe).
 * A word scores its own unigram contribution plus half of every bigram it is part of.
 * @returns {Map<string, number>} token -> weight in (0, 1], strongest word = 1
 */
export function suspiciousWords(model, tokens, x, categoryIndex) {
  const wc = model.coef[categoryIndex];
  const ws = model.coef[model.safeIndex];
  const contribution = (term) => {
    const j = model.index.get(term);
    if (j === undefined || !x.has(j)) return 0;
    return x.get(j) * (wc[j] - ws[j]);
  };

  const score = new Map();
  for (const t of new Set(tokens)) score.set(t, contribution(t));
  const seenBigrams = new Set();
  for (let i = 0; i + 1 < tokens.length; i++) {
    const bigram = `${tokens[i]} ${tokens[i + 1]}`;
    if (seenBigrams.has(bigram)) continue; // a feature counts once, like its tf-idf value
    seenBigrams.add(bigram);
    const half = contribution(bigram) / 2;
    if (half === 0) continue;
    score.set(tokens[i], score.get(tokens[i]) + half);
    score.set(tokens[i + 1], score.get(tokens[i + 1]) + half);
  }

  const ranked = [...score].filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, HIGHLIGHT.maxWords);
  if (ranked.length === 0) return new Map();
  const top = ranked[0][1];
  return new Map(ranked.filter(([, s]) => s >= HIGHLIGHT.minFractionOfTop * top).map(([t, s]) => [t, s / top]));
}

/** Splits the original text into ordered {text, flagged, weight} pieces for the frontend. */
export function buildSegments(text, toks, flagged) {
  const segments = [];
  const pushPlain = (s) => {
    if (!s) return;
    const last = segments[segments.length - 1];
    if (last && !last.flagged) last.text += s;
    else segments.push({ text: s, flagged: false, weight: 0 });
  };
  let cursor = 0;
  for (const t of toks) {
    if (!flagged.has(t.token)) continue;
    pushPlain(text.slice(cursor, t.start));
    segments.push({ text: text.slice(t.start, t.end), flagged: true, weight: Math.round(flagged.get(t.token) * 1000) / 1000 });
    cursor = t.end;
  }
  pushPlain(text.slice(cursor));
  return segments;
}

// What the LLM is told was flagged. Links and numbers are described, not repeated,
// so the explanation has no reason to echo them back.
const describeToken = (token, surface) =>
  ({ __url__: 'a link', __phone__: 'a phone number', __num__: 'an amount or number' })[token] || surface;

export function analyzeMessage(model, text) {
  const toks = tokenizeWithOffsets(text);
  const tokens = toks.map((t) => t.token);
  const x = vectorize(model, tokens);
  const probs = predictProba(model, x);

  const scamProbability = 1 - probs[model.safeIndex];
  let categoryIndex = -1;
  probs.forEach((p, k) => {
    if (k !== model.safeIndex && (categoryIndex === -1 || p > probs[categoryIndex])) categoryIndex = k;
  });

  const verdict = decideVerdict({ scamProbability, tokenCount: tokens.length, knownFeatures: x.size });
  const flagged =
    verdict === 'scam' || verdict === 'suspicious' ? suspiciousWords(model, tokens, x, categoryIndex) : new Map();

  const flaggedWords = [...flagged.keys()].map((tok) => describeToken(tok, text.slice(...firstSpan(toks, tok))));
  return {
    verdict,
    scamProbability: Math.round(scamProbability * 10000) / 10000,
    category: model.classes[categoryIndex],
    segments: buildSegments(text, toks, flagged),
    flaggedWords: [...new Set(flaggedWords)],
  };
}

function firstSpan(toks, token) {
  const t = toks.find((x) => x.token === token);
  return [t.start, t.end];
}
