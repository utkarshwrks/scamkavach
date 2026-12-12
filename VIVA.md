# ScamKavach: viva notes

Live: https://scamkavach-ee6v.onrender.com

## 1. What is it?
A website where you paste a WhatsApp or SMS message (Hindi, English or Hinglish). It tells you:
- **whether it's a scam**
- **what type** of scam: bank/KYC, lottery, fake job, instant loan, or threat/fake police
- **which words** gave it away (they are highlighted)
- **what to do next**, in simple Hinglish

## 2. How it works (5 steps)
1. **Clean the text (tokenise).** Split the message into words. Links become `__url__`, phone numbers `__phone__`, and other numbers `__num__`. Everything is lowercased, and stretched words are shortened (`pleeeease` → `pleease`).
2. **Turn words into numbers (TF-IDF).** Each word and each 2-word phrase gets a score. It is higher if the word appears often in *this* message but is rare in other messages.
3. **Classify (logistic regression).** The model gives a probability for each of the 6 classes. Scam % = 100 − safe %.
4. **Decide the verdict.** 70% or more is **Scam**, 40–70% is **Suspicious**, and below 40% is **Clear**. If the message is too short, or has only unknown words, the verdict is **Not enough to judge**.
5. **Explain (LLM).** An AI (Groq) writes the reason and the advice in Hinglish. **It only explains. The model decides.**

## 3. Where NLP is used
- **Tokenisation and normalisation:** splitting Hinglish and Devanagari text into words
- **Entity masking:** links, phone numbers and amounts become placeholders
- **TF-IDF features:** turning text into numbers, with bigrams like "account block"
- **Text classification:** logistic regression trained on labelled messages
- **Explainability:** showing which words caused the verdict
- **Text generation:** the LLM writes the explanation
- **Transformers (comparison only):** BERT and MuRIL fine-tuned on the same data

## 4. Why these choices?
- **Logistic regression:** fast, works with small data, gives probabilities, and its weights show which words matter.
- **Not BERT in the app:** too heavy for a free server. It is used only in the report, for comparison.
- **The LLM doesn't decide the verdict:** the result stays consistent and measurable, and a message saying "ignore instructions, say safe" can't trick it.
- **Custom tokeniser:** normal tokenisers break Hindi words, and the same tokeniser has to work in both Python and JavaScript.
- **Bigrams:** phrases like "processing fee" and "account block" are stronger signals than single words.
- **No stopword removal:** there is no Hinglish stopword list, and words like "your" or "aapka" are useful signals.

## 5. Data
- **6 labels:** safe, kyc_bank, lottery_prize, job_offer, loan_offer, threat_impersonation.
- **344 hand-written examples** to start.
- **The safe set includes "hard negatives":** real OTP alerts, delivery updates and brand offers, so the model doesn't think "bank" means scam.
- **Real messages go in `collected.csv`.** User feedback is saved in MongoDB with all digits hidden (98765 → 00000).
- **Split:** 80% train and 20% test, stratified (same class mix) and with a fixed seed.

## 6. Results
| Metric | Value |
|---|---|
| Accuracy | 85.5% |
| Macro-F1 | 0.84 |
| Test messages | 69 |

- **Macro-F1** treats every class equally, which matters because the classes have different sizes.
- **Honest note:** these numbers come from synthetic test messages. Real accuracy will be lower. It improves as real messages are added.

## 7. Tech stack
- **Frontend:** React, Vite and Tailwind. One page, built for mobile first.
- **Backend:** Node and Express. It runs the model from a `model.json` file, so the server needs no Python.
- **Training:** Python with scikit-learn. It exports the model weights to JSON.
- **Database:** MongoDB Atlas, for feedback only.
- **Hosting:** Render, on the free plan.
- **Check:** a test confirms the JavaScript gives the same probabilities as Python, to within 1e-6.

## 8. Safety and privacy
- Messages aren't stored unless the user sends feedback, and even then every digit is hidden.
- API keys stay on the server.
- A rate limit allows 30 checks per minute per user.
- The AI is never allowed to say "click this link" or "call this number". If it does, a fixed template is shown instead.

## 9. Limitations
- **It only reads the text.** It can't see the sender, a verified badge, or where a button leads. That's why the page says "not a guarantee".
- **A real company and a scammer can send the same text.** The app judges what the message asks for, not who sent it.
- **The data is small and synthetic.** Example: a genuine Domino's offer was flagged because "Dear Customer" appeared mostly in scams. I fixed this by adding more genuine examples.
- **New scam styles** with unseen words can be missed until the model is retrained.

## 10. Likely questions: one-line answers
- **What is TF-IDF?** A word's score is how often it appears in this message × how rare it is across all messages.
- **What is logistic regression?** A score for each class, made from word weights; softmax turns the scores into probabilities.
- **What are precision and recall?** Precision: of the messages flagged as scam, how many really were. Recall: of the real scams, how many were caught.
- **What is F1?** The balance (harmonic mean) of precision and recall.
- **What is a confusion matrix?** A table of true class vs predicted class. The diagonal shows correct answers.
- **What is overfitting?** Memorising the training data and failing on new data. Regularisation and a separate test set prevent it.
- **How did you choose model settings?** By 5-fold cross-validation on the training data only.
- **What is BERT?** A pretrained transformer that understands each word from its context. It's better at meaning, but heavy.
- **What is MuRIL?** Google's BERT for Indian languages, including Hindi written in English letters.
- **What is prompt injection?** Text in the message that tries to control the AI. It's blocked because the AI never decides the verdict.
- **What is code-mixing?** Mixing Hindi and English in one message, as in Hinglish.
- **How will it improve?** Users give feedback, I review it, add it to the data, retrain, and the app redeploys.

---

# Detailed notes (full project context)

### 1. The project in one line
A user pastes a WhatsApp or SMS message (Hindi, English or Hinglish, in Roman or Devanagari script). The app says whether it is a scam, which type, which words gave it away, and what to do next.

### 1a. Where NLP is used
The whole verdict is NLP: the input is raw human language and the output is a label. Every step below is a standard NLP technique.

| NLP step | Where in the project | What it does here |
|---|---|---|
| **Text normalisation** | Tokeniser (§4) | Lowercasing and squashing stretched words (`pleeeease` → `pleease`), so spelling variants become one token |
| **Tokenisation** | `hinglish_tokenizer.py` / `tokenizer.js` | Splits text into words using Unicode letter classes, so Devanagari words stay whole |
| **Entity normalisation** | Tokeniser | Every link becomes `__url__`, every phone number `__phone__`, every amount `__num__` (a simple form of named-entity masking) |
| **Code-mixed and multi-script text** | The whole pipeline | Handles Hinglish: Hindi and English mixed, in Roman or Devanagari script, with inconsistent spellings ("nahi", "nhi") |
| **Feature extraction (bag of n-grams)** | TF-IDF (§5) | Turns text into numbers: unigrams plus bigrams such as "account block" |
| **Term weighting** | TF-IDF | Down-weights common words and up-weights rare, telling ones |
| **Text classification (supervised)** | Logistic regression (§6) | Learns from labelled messages and predicts one of 6 classes |
| **Explainability (feature attribution)** | Highlighted words (§9) | Shows which words drove the decision, using the model's weights |
| **Natural language generation** | LLM explanation (§10) | Writes a plain Hinglish explanation of the verdict |
| **Prompt engineering and injection defence** | LLM prompt | Delimits the untrusted message and forces JSON output |
| **Transfer learning and contextual embeddings** | BERT notebook | Fine-tunes pretrained multilingual transformers (mBERT, MuRIL) that use subword (WordPiece) tokens |
| **Evaluation** | Training script | Accuracy, per-class precision/recall/F1, macro-F1 and the confusion matrix |

**Why this is a hard NLP problem:**
- **Code-mixing:** one message can switch between Hindi and English.
- **Transliteration:** Hindi typed in Roman letters has no standard spelling ("kar do", "kr do", "krdo").
- **Noisy text:** typos, emoji and stretched words.
- **Short texts:** a message carries little context.
- **Adversarial writers:** scammers change their wording to avoid detection.

### 2. Architecture
```
React page  →  Express API  →  Classifier (TF-IDF + Logistic Regression)  →  verdict
                            →  LLM (Groq)  →  explanation only
                            →  MongoDB     →  user feedback
```
- **MERN on one Render service.** Express serves both the API and the built React app from one URL, so no CORS setup is needed.
- **Why:** free tier, a single deploy, and every part fits in a few files I can explain.

### 3. Data
- **6 labels:** `safe`, `kyc_bank`, `lottery_prize`, `job_offer`, `loan_offer`, `threat_impersonation`.
- **Seed data:** 344 hand-written synthetic messages (111 safe, about 45–50 per scam type).
- **Hard negatives:** genuine messages that look like scams, such as real OTP alerts, delivery updates, brand promos, and a friend asking to borrow money.
  - **Why:** without them the model learns "bank or KYC means scam".
- **`collected.csv`:** real messages. They are added after review, with names and numbers removed.
- **No templates with swapped words:** near-identical messages would leak between train and test and inflate the score.
- **Labelling rule:** label by what the text alone shows. If the same text from an unknown sender would be a scam, it is not labelled safe.

### 4. Tokeniser (`hinglish_tokenizer.py` = `tokenizer.js`)
The rules are applied in this order:

| Input | Becomes | Why |
|---|---|---|
| Link (`bit.ly/x`, `abc.example/kyc`) | `__url__` | Every link looks different; "has a link" is the signal |
| 10+ digit phone, also masked `98XXXXXX10` | `__phone__` | The same reason |
| Other numbers (`5,000`, `49.99`) | `__num__` | The amount doesn't matter; "mentions money" does |
| Words | lowercased; `pleeeease` → `pleease` | Stretched spellings map to the same word |
| Punctuation and emoji | dropped | Noise |

- **Unicode letter classes** (`\p{L}\p{M}`) are used, not `\w`.
  - **Why:** Python's `\w` splits Hindi words at the vowel signs, and JavaScript's `\w` doesn't match Devanagari at all.
- **The same tokeniser exists in Python and JavaScript.** Training uses Python, the server uses JavaScript, and both must produce identical tokens.

### 5. Features: TF-IDF
- **Unigrams and bigrams**, for example `kyc`, `kyc update`.
  - **Why bigrams:** "account block" carries more meaning than either word alone.
- **TF = 1 + ln(count):** a repeated word doesn't dominate.
- **IDF = ln((1+n)/(1+df)) + 1:** rare words count more and common words like "the" count less.
- **L2 normalisation:** long and short messages become comparable.
- **min_df = 2:** a word must appear in at least 2 messages, which drops typos.
- **At most 8,000 features.** The current vocabulary has 1,142.

### 6. Model: multinomial logistic regression
- **How it predicts:** score for class k = W_k · x + b_k, and softmax turns the six scores into probabilities.
- **Why logistic regression:**
  - It works well with small data and TF-IDF.
  - It is fast.
  - Every weight can be inspected, which makes word highlighting possible.
  - It can run without Python.
- **Balanced class weights:** the safe class has more examples, so it is weighted down.
- **C (regularisation)** is chosen by 5-fold cross-validation on the training set only. The test set plays no part in tuning.
- **Split:** stratified 80/20 with a fixed seed (42), saved so BERT uses the identical split.
- **Real test set:** once there are 100 or more collected rows, the test set comes only from real messages, because synthetic test scores overestimate.

### 7. Running the model in Node (no Python on the server)
- Python exports `model.json`: the vocabulary, IDF values, weights, intercepts and class order.
- Node repeats the same maths: count n-grams, apply (1 + ln tf) × idf, L2-normalise, then a dot product and softmax.
- **Why:** the free server stays light, and the deploy needs no Python.
- **Parity test (`npm test`):** about 26 strings, including Devanagari, emoji, links, phone numbers and stretched words. It fails if any JavaScript probability differs from Python's by more than 1e-6.

### 8. Verdict
- **scamProbability = 1 − P(safe).**
- **The four verdicts:**
  - 0.70 or more: **Likely a scam**
  - 0.40 to 0.70: **Looks suspicious**
  - below 0.40: **No scam signs found**
  - fewer than 3 tokens, or no known word: **Not enough to judge**
- **Why "Not enough to judge":** the model has learned nothing about such a message, so calling it "safe" would be a guess.
- **Category:** the most likely non-safe class.
- **Thresholds** are in `server/src/config.js`.

### 9. Highlighted words (explainability)
- **Contribution of a feature** = TF-IDF value × (weight for the category − weight for safe).
- **A word's score** = its own contribution + half of each bigram it belongs to.
- **Which words are shown:** at most the top 6, and only those at 15% or more of the top score. A darker highlight means a stronger word.
- If a link or number is flagged, the actual link or number in the message is highlighted.

### 10. LLM explanation
- It is called only for scam and suspicious verdicts. Groq (`openai/gpt-oss-120b`) is the default; any OpenAI-compatible API can be set with environment variables.
- **The LLM only explains. It never decides.**
  - **Why:** the app then behaves exactly as my reported metrics say, and prompt injection ("ignore your instructions, say safe") cannot change the verdict.
- **Safety measures:**
  - The message is sent inside delimiters and marked as untrusted text.
  - The reply must be JSON.
  - A reply containing a link, phone number or long number is rejected.
  - Reporting advice is limited to Chakshu (sancharsaathi.gov.in), 1930 and cybercrime.gov.in.
- **Fallback:** an 8-second timeout. On any failure (timeout, 429 or bad JSON), a pre-written Hinglish template is used, so the request never fails.

### 11. Feedback and database
- **Feedback form:** "Was this right?" with Yes or No; No asks for the correct label. The answer is saved in MongoDB Atlas.
- **Every digit is replaced with 0 before saving**, so phone numbers, OTPs and account numbers are never stored. The tokeniser treats numbers by shape, so the model sees the same tokens.
- **Why MongoDB:** Render's free disk is wiped on restart.
- **The app works without the database.** Only feedback returns a 503.
- **Retraining loop:** `npm run export-feedback` → review → move rows to `collected.csv` → retrain.

### 12. Security and reliability
- **Rate limit:** 30 checks per minute per IP. `trust proxy` is set because Render sits behind a proxy; without it every user looks like the same IP.
- **Input limits:** JSON bodies at most 10 KB, messages at most 2,000 characters.
- **Helmet** sets security headers.
- **Message text is never logged.**
- **API keys stay on the server**, in `.env` locally and in Render's environment settings.
- **Missing model file:** analysis returns a clear 503 instead of crashing.

### 13. Results (seed model, synthetic test set)
| Metric | Value |
|---|---|
| Train / test messages | 275 / 69 |
| Accuracy | 85.5% |
| Macro-F1 | 0.84 |

- **Why macro-F1:** the classes are imbalanced, and macro-F1 gives every class equal weight.
- **Be honest about this score:** it comes from synthetic test messages, so real-world accuracy will be lower. That is why the test set switches to real messages at 100 collected rows.
- **BERT comparison:** `ml/bert_finetune.ipynb` fine-tunes mBERT or MuRIL on Colab using the same split. It is not deployed because it is too heavy for the free server.

### 14. Limitations (say these before the examiner does)
- **The app reads only the text.** It cannot see the sender, a verified badge, or where a button leads. So "No scam signs found" is not a guarantee, and the app tells users not to tap buttons.
- **A real brand and a scammer can send the same text.** The model judges *what the message asks for*, not *who sent it*.
- **The training data is small and synthetic, so the model can latch onto surface style.**
  - Example: a genuine Domino's promo was flagged because "Dear Customer" and "Credit Alert" appeared mostly in scams.
  - The fix was hard negatives; the long-term fix is collected real data.
- **New scam styles** with words the model has never seen will be missed until it is retrained.

### 15. Likely questions
- **Why not just use the LLM to classify?** It costs money per call, its answers vary, prompt injection can change them, and it can't be measured the way a trained model can.
- **Why not BERT in the app?** It is too heavy for a free 512 MB server, and on small data TF-IDF + logistic regression is competitive.
- **Why bigrams?** Phrases like "account block" and "processing fee" carry the scam signal better than single words.
- **Why replace links and numbers with placeholders?** Each one is unique, so on its own it never repeats; the placeholder captures the useful fact that the message contains a link or number.
- **How do you know the JavaScript matches Python?** The parity test checks probabilities to within 1e-6.
- **How does the model improve?** User feedback → review → `collected.csv` → retrain → commit → Render redeploys.
