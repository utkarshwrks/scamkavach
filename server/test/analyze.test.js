import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeMessage, decideVerdict } from '../src/analyze.js';
import { loadModel } from '../src/classifier.js';
import { hideDigits } from '../src/db.js';
import { hasUnsafeContent, parseExplanation } from '../src/explain.js';

const model = loadModel(new URL('../model/model.json', import.meta.url));

test('verdict thresholds and the uncertain rule', () => {
  assert.equal(decideVerdict({ scamProbability: 0.9, tokenCount: 2, knownFeatures: 2 }), 'uncertain');
  assert.equal(decideVerdict({ scamProbability: 0.9, tokenCount: 10, knownFeatures: 0 }), 'uncertain');
  assert.equal(decideVerdict({ scamProbability: 0.7, tokenCount: 10, knownFeatures: 5 }), 'scam');
  assert.equal(decideVerdict({ scamProbability: 0.4, tokenCount: 10, knownFeatures: 5 }), 'suspicious');
  assert.equal(decideVerdict({ scamProbability: 0.39, tokenCount: 10, knownFeatures: 5 }), 'clear');
});

test('segments rebuild the original message exactly and flag the actual link', () => {
  const text = 'Dear customer, aapka SBI account aaj block ho jayega.\nKYC update karo: sbi-kyc.example/verify';
  const r = analyzeMessage(model, text);
  assert.equal(r.segments.map((s) => s.text).join(''), text);
  assert.equal(r.verdict, 'scam');
  const flagged = r.segments.filter((s) => s.flagged);
  assert.ok(flagged.length > 0 && flagged.length <= 12);
  assert.ok(flagged.every((s) => s.weight > 0 && s.weight <= 1));
});

test('very short messages are uncertain, not clear', () => {
  assert.equal(analyzeMessage(model, 'ok').verdict, 'uncertain');
  assert.equal(analyzeMessage(model, '🙏🙏').verdict, 'uncertain');
});

test('feedback text has every digit hidden', () => {
  assert.equal(hideDigits('Call 98765 43210, OTP ४८२९१३'), 'Call 00000 00000, OTP 000000');
});

test('LLM replies are parsed defensively', () => {
  const good = '```json\n{"summary":"Ye KYC scam hai.","redFlags":["Jaldbaazi"],"whatToDo":["OTP mat do"]}\n```';
  assert.deepEqual(parseExplanation(good), { summary: 'Ye KYC scam hai.', redFlags: ['Jaldbaazi'], whatToDo: ['OTP mat do'] });
  assert.equal(parseExplanation('Sorry, I cannot help'), null);
  assert.equal(parseExplanation('{"summary": ""}'), null);
});

test('explanations with links or numbers from the message are rejected', () => {
  const base = { summary: 'Scam hai.', redFlags: ['x'], whatToDo: ['Chakshu par report karein: sancharsaathi.gov.in', 'Paise gaye to 1930 par call karein'] };
  assert.equal(hasUnsafeContent(base), false);
  assert.equal(hasUnsafeContent({ ...base, whatToDo: ['Verify at sbi-kyc.example/verify'] }), true);
  assert.equal(hasUnsafeContent({ ...base, whatToDo: ['Call 98XXXXXX10'] }), true);
});
