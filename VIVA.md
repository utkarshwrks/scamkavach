# ScamKavach: viva notes

**Live:** https://scamkavach-ee6v.onrender.com

Each topic appears once, in the order the app works. Read the bold line first; the bullets are the detail.

---

## 1. The project
**Paste a WhatsApp or SMS message (Hindi, English or Hinglish). The app says whether it's a scam, what type, which words gave it away, and what to do next.**
- **6 labels:** `safe`, `kyc_bank` (fake KYC, blocked account, OTP requests), `lottery_prize`, `job_offer` (fake jobs and tasks), `loan_offer` (instant loan apps), `threat_impersonation` (police, courier, "digital arrest", electricity disconnection).

## 2. Architecture and tech stack
```
React page  →  Express API  →  Classifier (TF-IDF + Logistic Regression)  →  verdict
                            →  LLM (Groq)   →  explanation only
                            →  MongoDB      →  user feedback
```
- **Frontend:** React, Vite and Tailwind. One page, built for mobile first.
- **Backend:** Node and Express. It runs the trained model from `model.json`, so the server needs no Python.
- **Training:** Python with scikit-learn, done offline. The weights are exported to JSON.
- **Database:** MongoDB Atlas, for feedback only.
- **Hosting:** one free Render service that serves both the page and the API, so there's a single URL and no CORS setup.

## 3. How it works (the 5 steps)
1. **Tokenise:** clean the text and split it into words.
2. **TF-IDF:** turn the words into numbers.
3. **Logistic regression:** give a probability for each of the 6 classes.
4. **Verdict:** Scam, Suspicious, Clear, or Not enough to judge.
5. **LLM:** write the explanation in Hinglish. **The model decides; the LLM only explains.**

## 4. Where NLP is used
**The whole verdict is NLP: raw human language goes in, and a label comes out.**

| NLP technique | Where |
|---|---|
| Tokenisation and normalisation | splitting Hinglish and Devanagari text; `pleeeease` → `pleease` |
| Entity masking | links → `__url__`, phone numbers → `__phone__`, amounts → `__num__` |
| Code-mixed, multi-script text | Hindi and English mixed, in Roman or Devanagari script |
| Feature extraction (TF-IDF, n-grams) | unigrams plus bigrams like "account block" |
| Text classification | logistic regression on labelled messages |
| Explainability | highlighting the words that drove the verdict |
| Text generation | the LLM's Hinglish explanation |
| Unknown words (OOV) | words not in the vocabulary are ignored; if none are known, the verdict is "Not enough to judge" |
| Prompt engineering | the message is delimited as untrusted, and the reply is forced into JSON |
| Transfer learning (comparison) | BERT and MuRIL fine-tuned in Colab, using subword (WordPiece) tokens and attention |
| Evaluation | accuracy, precision, recall, F1, macro-F1, confusion matrix |

**Why it's hard:**
- **Code-mixing:** Hindi and English switch within one message.
- **No standard spelling:** "kar do", "kr do" and "krdo" are the same phrase.
- **Noisy text:** typos and emoji.
- **Short messages:** little context.
- **Adversarial writers:** scammers keep changing their wording.

## 5. Data
**344 hand-written starter messages, plus real messages collected later.**
- **Class counts:** 111 safe and about 45–50 of each scam type.
- **Hard negatives:** genuine messages that look like scams, such as real OTP alerts, delivery updates, brand offers, and a friend asking to borrow money. Without them, the model learns "bank means scam".
- **Each message is written individually.** Templates with swapped words would leak between train and test and inflate the score.
- **Real messages go in `collected.csv`**, with names and numbers removed.
- **Labelling rule:** label by what the text alone shows. If the same text from an unknown sender would be a scam, it isn't labelled safe.

## 6. Tokeniser
**This step cleans the text and splits it into tokens. The same rules exist in Python (training) and JavaScript (server).**

| Input | Becomes | Why |
|---|---|---|
| Link (`bit.ly/x`, `abc.example/kyc`) | `__url__` | every link is unique; "has a link" is the signal |
| Phone number (10+ digits, or masked like `98XXXXXX10`) | `__phone__` | same reason |
| Other numbers (`5,000`, `49.99`) | `__num__` | "mentions money" matters, not the exact amount |
| Words | lowercased, stretched letters shortened | spelling variants become the same token |
| Punctuation and emoji | dropped | noise |

- **Unicode letter classes (`\p{L}\p{M}`), not `\w`:** the usual `\w` breaks Hindi words at the vowel signs.
- **No stopword removal or stemming:** there is no Hinglish stopword list or stemmer, and words like "your" and "aapka" are useful signals.

## 7. TF-IDF features
**A word's score is how often it appears in this message × how rare it is across all messages.**
- **TF** = 1 + ln(count). This stops repeated words from dominating.
- **IDF** = ln((1+N)/(1+df)) + 1. Rare words count more.
- **L2 normalisation:** long and short messages become comparable.
- **Unigrams + bigrams:** phrases like "processing fee" are stronger signals than single words.
- **`min_df=2`:** a word must appear in at least 2 messages, which drops typos. The vocabulary has 1,142 terms.

## 8. Model: logistic regression
**Each class gets a score from the word weights; softmax turns the scores into probabilities.**
- **Score:** score_k = w_k · x + b_k.
- **Softmax:** P(k) = e^score_k / Σ e^score_j.
- **Why logistic regression:**
  - fast, and good with small data
  - gives probabilities, which the thresholds need
  - its weights show which words matter
  - it can run in Node
- **Balanced class weights:** "safe" has more examples, so it is weighted down.
- **C (regularisation strength)** is chosen by 5-fold cross-validation on the training set only.
- **Split:** 80/20, stratified, with a fixed seed. The test set switches to real messages once there are 100 collected rows.

## 9. Running the model in Node
**Python exports the weights; Node repeats the same maths. The server needs no Python.**
- `model.json` holds the vocabulary, IDF values, weights, intercepts and class order.
- **Parity test (`npm test`):** about 26 tricky strings, including Hindi, emoji, links and stretched words. JavaScript must match Python's probabilities to within 1e-6.

## 10. Verdict
**Scam % = 1 − P(safe).**
- **The four verdicts:**
  - 70% or more → **Likely a scam**
  - 40–70% → **Looks suspicious**
  - below 40% → **No scam signs found**
  - fewer than 3 words, or no word the model knows → **Not enough to judge**
- **Why the Suspicious band:** missing a scam is worse than a false alarm.
- **Category:** the most likely non-safe class.
- **Thresholds** are in `server/src/config.js`.

## 11. Highlighted words
**The app shows which words pushed the model towards "scam".**
- **A word's score** = its TF-IDF value × (weight for the scam type − weight for safe), plus half of each bigram it's part of.
- **Which words are shown:** at most the top 6, and only those at 15% or more of the top score. A darker highlight means a stronger word.

## 12. LLM explanation
**An AI (Groq) writes "why" and "what to do" in simple Hinglish. It only explains; it never decides.**
- **Why it doesn't decide:**
  - the result stays consistent and measurable
  - prompt injection ("ignore instructions, say safe") can't change the verdict
- **Safety:**
  - the message is sent inside delimiters and marked as untrusted
  - the reply must be JSON
  - a reply with a link or phone number is rejected
  - reporting advice is limited to Chakshu (sancharsaathi.gov.in), 1930 and cybercrime.gov.in
- **Fallback:** an 8-second timeout. On any error, a pre-written template is shown, so the app never fails.

## 13. Feedback and database
**"Was this right?" Yes or No. The answer is saved to MongoDB and grows the dataset.**
- **Every digit is replaced with 0 before saving** (98765 → 00000), so no phone numbers or OTPs are stored.
- **Why MongoDB:** Render's free disk is wiped on restart.
- **The app works without the database.** Only feedback is affected.
- **Retraining loop:** `npm run export-feedback` → review → `collected.csv` → retrain → push → Render redeploys.

## 14. Security and privacy
- Checked messages aren't stored or logged. Only feedback is saved, with digits hidden.
- **Rate limit:** 30 checks per minute per user. `trust proxy` is set so Render's proxy doesn't make every user look like one IP.
- **Input limits:** requests up to 10 KB, messages up to 2,000 characters.
- **Helmet** adds security headers.
- **API keys stay on the server.**

## 15. Results
| Metric | Value |
|---|---|
| Train / test messages | 275 / 69 |
| Accuracy | 85.5% |
| Macro-F1 | 0.84 |

- **Why macro-F1:** the classes have different sizes, and macro-F1 treats every class equally.
- **Be honest:** these numbers come from synthetic test messages. Real accuracy will be lower.
- **BERT comparison:** the Colab notebook fine-tunes mBERT and MuRIL on the same split. It isn't deployed because it's too heavy for the free server.

## 16. Limitations (say these before the examiner does)
- **It only reads the text.** It can't see the sender, a verified badge, or where a button leads. That's why the page says "not a guarantee".
- **A real company and a scammer can send the same text.** The app judges what the message asks for, not who sent it.
- **The data is small and synthetic.** A genuine Domino's offer was flagged because "Dear Customer" appeared mostly in scams. I fixed this by adding genuine examples; the real fix is collected data.
- **New scam styles** with unseen words can be missed until the model is retrained.

## 17. Likely questions: one-line answers
- **What is TF-IDF?** How often a word appears in this message × how rare it is across all messages.
- **What is logistic regression?** Word weights give each class a score; softmax turns the scores into probabilities.
- **Precision vs recall?** Precision: of the messages flagged as scams, how many really were. Recall: of the real scams, how many were caught.
- **What is F1?** The harmonic mean of precision and recall.
- **What is a confusion matrix?** A table of true vs predicted class. The diagonal shows correct answers.
- **What is overfitting?** Memorising the training data and failing on new data. Regularisation and a separate test set prevent it.
- **How did you tune the model?** 5-fold cross-validation on the training data only.
- **What is data leakage?** Test information influencing training. Avoided by removing duplicates, writing each message individually, and tuning only on the training set.
- **Why not BERT in the app?** Too heavy for a free 512 MB server, and on small data TF-IDF is competitive.
- **What is BERT?** A pretrained transformer that understands each word from its context.
- **What is MuRIL?** Google's BERT for Indian languages, including Hindi written in English letters.
- **What is prompt injection?** Text in the message that tries to control the AI. It's blocked because the AI never decides the verdict.
- **What is code-mixing?** Mixing two languages in one message, as in Hinglish.
- **Why not use the LLM to classify?** Its answers vary, each call costs money, it can't be measured like a trained model, and prompt injection could change it.
- **How will it improve?** Feedback → review → add to data → retrain → redeploy.
