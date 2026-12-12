// TF-IDF + multinomial logistic regression inference, reproducing scikit-learn exactly.
//
//   1. count every in-vocabulary unigram and bigram ("kyc", "kyc update")
//   2. tf-idf value  = (1 + ln(count)) * idf          (sublinear_tf=True)
//   3. L2-normalise the vector                         (norm='l2')
//   4. score_k = W_k . x + b_k  for each class k
//   5. softmax over the scores -> probabilities       (multinomial LogisticRegression.predict_proba)
//
// The vector is sparse: a Map from feature index to value, so step 4 only touches
// the handful of features present in the message.
import fs from 'node:fs';

export function loadModel(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const t = raw.tfidf;
  const supported =
    t.ngramRange[0] === 1 && t.ngramRange[1] === 2 && t.sublinearTf === true && t.norm === 'l2' && t.ngramJoiner === ' ';
  if (!supported) throw new Error(`model.json uses TF-IDF settings this server does not implement: ${JSON.stringify(t)}`);
  if (raw.coef.length !== raw.classes.length || raw.coef[0].length !== raw.vocabulary.length) {
    throw new Error('model.json is inconsistent: coef shape does not match classes x vocabulary');
  }
  return {
    ...raw,
    index: new Map(raw.vocabulary.map((term, i) => [term, i])),
    safeIndex: raw.classes.indexOf('safe'),
  };
}

/** The n-gram terms scikit-learn builds from a token list: all unigrams, then all bigrams. */
export function ngrams(tokens) {
  const terms = [...tokens];
  for (let i = 0; i + 1 < tokens.length; i++) terms.push(`${tokens[i]} ${tokens[i + 1]}`);
  return terms;
}

/** @returns {Map<number, number>} feature index -> L2-normalised tf-idf value */
export function vectorize(model, tokens) {
  const counts = new Map();
  for (const term of ngrams(tokens)) {
    const j = model.index.get(term);
    if (j !== undefined) counts.set(j, (counts.get(j) || 0) + 1);
  }
  const x = new Map();
  let sumSq = 0;
  for (const [j, count] of counts) {
    const v = (1 + Math.log(count)) * model.idf[j];
    x.set(j, v);
    sumSq += v * v;
  }
  const norm = Math.sqrt(sumSq);
  if (norm > 0) for (const [j, v] of x) x.set(j, v / norm);
  return x;
}

/** @returns {number[]} one probability per class, in model.classes order */
export function predictProba(model, x) {
  const scores = model.coef.map((row, k) => {
    let s = model.intercept[k];
    for (const [j, v] of x) s += row[j] * v;
    return s;
  });
  const max = Math.max(...scores); // subtract the max so Math.exp never overflows
  const exps = scores.map((s) => Math.exp(s - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}
