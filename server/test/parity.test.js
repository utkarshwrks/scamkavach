// The JavaScript classifier must reproduce scikit-learn's probabilities.
// If this fails, the bug is in the tokeniser or the maths: fix that, never the tolerance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { loadModel, predictProba, vectorize } from '../src/classifier.js';
import { tokenize } from '../src/tokenizer.js';

const modelPath = new URL('../model/model.json', import.meta.url);
const parity = JSON.parse(fs.readFileSync(new URL('../model/parity.json', import.meta.url), 'utf8'));
const model = loadModel(modelPath);
const TOLERANCE = 1e-6;

test('parity file and model agree on class order', () => {
  assert.deepEqual(parity.classes, model.classes);
  assert.ok(parity.cases.length >= 20, 'expected about 25 parity strings');
});

for (const c of parity.cases) {
  test(`parity: ${JSON.stringify(c.text).slice(0, 60)}`, () => {
    const tokens = tokenize(c.text);
    assert.deepEqual(tokens, c.tokens, 'tokens differ from Python');
    const probs = predictProba(model, vectorize(model, tokens));
    probs.forEach((p, k) => {
      const diff = Math.abs(p - c.probabilities[k]);
      assert.ok(diff <= TOLERANCE, `${model.classes[k]}: JS ${p} vs Python ${c.probabilities[k]} (diff ${diff})`);
    });
  });
}
