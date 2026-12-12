# ScamKavach

A Hinglish scam-message detector. Paste a WhatsApp or SMS message (Hindi, English or both, in Roman or Devanagari script). The app tells you whether it looks like a scam, what type of scam, which words gave it away, and what to do next.

- **Verdict:** a TF-IDF + logistic regression classifier. It is trained offline in Python and runs in Node from exported weights.
- **Explanation:** an LLM (Groq by default) writes it in simple Hinglish. The LLM cannot change the verdict.
- **Feedback:** stored in MongoDB Atlas with every digit replaced by 0. This is how the dataset grows.
- **Hosting:** everything runs on free tiers: one Render web service, an Atlas M0 cluster and a Groq API key.

```
client/   React + Vite + Tailwind v4 (one page)
server/   Express 5: tokenizer, classifier, LLM call, Mongoose, tests
  model/  model.json, metrics.json, parity.json  (written by the training script, committed)
ml/       train_baseline.py, hinglish_tokenizer.py, data/, bert_finetune.ipynb
render.yaml
```

## How a message is analysed

1. **Tokenise** (`server/src/tokenizer.js`, identical to `ml/hinglish_tokenizer.py`). The tokeniser applies these rules in order:
   - Links become `__url__`.
   - Phone-like numbers (10 or more digits, with an optional +91 and spaces or dashes) become `__phone__`.
   - Other numbers become `__num__`.
   - Words are runs of Unicode letters and marks, so Devanagari words stay whole. They are lowercased, and stretched letters are shortened (`pleeeease` → `pleease`).
   - Punctuation and emoji are dropped.
2. **Vectorise:** count the known unigrams and bigrams, compute `(1 + ln tf) × idf` and L2-normalise.
3. **Classify:** compute `W·x + b` and apply softmax to get probabilities for six classes: `safe`, `kyc_bank`, `lottery_prize`, `job_offer`, `loan_offer` and `threat_impersonation`.
4. **Verdict:** `scamProbability = 1 − P(safe)`. At 0.70 or above the verdict is **scam**. From 0.40 it is **suspicious**. Below 0.40 it is **clear**. A message with fewer than 3 tokens, or with no token the model knows, is **uncertain**. The thresholds are in `server/src/config.js`.
5. **Highlight:** each word scores `tfidf × (w_category − w_safe)` for its unigram, plus half of every bigram it belongs to. Up to 6 words with positive scores are highlighted, and any word below 15% of the top score is dropped.
6. **Explain:** for scam and suspicious verdicts only, the LLM is called. The message is sent inside delimiters and marked as untrusted. The reply must be JSON. A reply that contains a link or phone number is rejected. On any failure (timeout, HTTP 429, bad JSON), the app uses a pre-written Hinglish template.

The parity test (`npm test`) runs the ~25 strings in `server/model/parity.json` through the JavaScript code. It fails if any probability differs from scikit-learn's by more than 1e-6.

## Local setup

You need Node 20.12 or newer, and Python 3.10 or newer for training.

```bash
npm install                         # root: installs `concurrently` for dev
npm install --prefix client
npm install --prefix server
cp server/.env.example server/.env  # then fill in MONGODB_URI and LLM_API_KEY (both optional)
npm run dev                         # API on :3000, Vite on :5173 (proxies /api)
```

Open http://localhost:5173.

The app works without either key:

- Without `MONGODB_URI`, feedback returns a polite 503.
- Without `LLM_API_KEY`, explanations come from the templates.

Other commands:

```bash
npm test             # parity + behaviour tests (Node's built-in runner)
npm run build        # builds client/dist and installs server deps (what Render runs)
npm start            # production server on $PORT (default 3000), serves client/dist too
```

## Free MongoDB Atlas cluster

1. Sign up at https://www.mongodb.com/cloud/atlas and create a free **M0** cluster.
2. **Database Access:** add a database user with a password, and give it the "Read and write to any database" role.
3. **Network Access:** add IP address `0.0.0.0/0` (allow access from anywhere). Render's free services have no fixed IP, so this is the simplest setup. The password is what protects the database.
4. **Connect → Drivers:** copy the connection string. Replace `<password>` with your password and add a database name before the `?`, for example:
   `mongodb+srv://scamuser:PASSWORD@cluster0.abcde.mongodb.net/scamkavach?retryWrites=true&w=majority`
5. Put the string in `server/.env` as `MONGODB_URI=...`. Use the same value later in Render.

## Groq API key

1. Sign in at https://console.groq.com and open **API Keys**, then **Create API Key**.
2. Put the key in `server/.env` as `LLM_API_KEY=...`.

To use another provider, set `LLM_BASE_URL` and `LLM_MODEL`. Any OpenAI-compatible `/chat/completions` endpoint works. The key is only ever used on the server.

## Deploy on Render (Blueprint)

1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and pick the repo. Render reads `render.yaml`, which defines one free web service:
   - build command: `npm run build`
   - start command: `npm start`
   - health check: `/api/health`
3. When Render asks, paste `MONGODB_URI` and `LLM_API_KEY`. They are marked `sync: false`, so they are never stored in the repo.
4. Open the `.onrender.com` URL once the deploy finishes.

> **The free service sleeps after 15 minutes without traffic.** The first request after that takes about a minute while it wakes up. The page tells the visitor when this is happening. While the page is open, it pings `/api/health` every 10 minutes so the server stays awake during a demo. **Open the URL a couple of minutes before you present.**

## Growing the dataset with real messages

1. Add real messages to `ml/data/collected.csv`, one per row, using the columns `text,label,source` with `source` set to `collected`. **Remove names, phone numbers, account numbers and links that identify real people first.** Wrap any text containing commas or line breaks in double quotes.
2. To use messages from app feedback, run:

   ```bash
   npm run export-feedback   # writes ml/review/feedback.csv (needs MONGODB_URI)
   ```

   Review those rows by hand, then copy the good ones into `collected.csv`. The training script never reads `ml/review/`.
3. Retrain, test and commit:

   ```bash
   cd ml
   python -m venv .venv && source .venv/bin/activate   # first time only
   pip install -r requirements.txt                       # first time only
   python train_baseline.py
   cd .. && npm test
   git add server/model ml/data ml/confusion_matrix.png && git commit -m "Retrain model"
   ```

   Pushing redeploys the app on Render with the new model.

Once `collected.csv` has **100 or more rows**, the test set is drawn only from collected (real) messages. That score is the one worth reporting. The split is saved to `ml/data/split/`, and the BERT notebook uses the same split.

The value of C (inverse regularisation strength) is chosen by 5-fold cross-validation on the training set only. The test set is used once, for the final numbers.

### No Python on your machine? Use Colab

1. Open https://colab.research.google.com and create a new notebook.
2. Upload `ml/hinglish_tokenizer.py`, `ml/train_baseline.py`, `ml/data/seed_synthetic.csv` and `ml/data/collected.csv` with the Files panel.
3. Run this cell. It recreates the folder layout the script expects.

   ```python
   !pip -q install regex scikit-learn matplotlib
   !mkdir -p proj/ml/data proj/server/model
   !mv hinglish_tokenizer.py train_baseline.py proj/ml/ && mv seed_synthetic.csv collected.csv proj/ml/data/
   !cd proj && python ml/train_baseline.py
   ```

4. Download the outputs and put them back in the same places in the repo:
   - `proj/server/model/model.json`, `metrics.json` and `parity.json` go in `server/model/`.
   - `proj/ml/confusion_matrix.png` goes in `ml/`.
   - `proj/ml/data/split/train.csv` and `test.csv` go in `ml/data/split/`.
5. Run `npm test` locally before committing.

## BERT comparison (Colab notebook)

`ml/bert_finetune.ipynb` fine-tunes `bert-base-multilingual-cased` on the same split and reports the same metrics and a confusion matrix. To try MuRIL, change `MODEL_NAME` to `google/muril-base-cased`. This model is for the report's comparison table only and is not deployed, because it is too heavy for the free instance.

1. Open the notebook in Colab: **File → Upload notebook**, or open it from GitHub.
2. Choose **Runtime → Change runtime type → T4 GPU**.
3. Either set `REPO_URL` to your GitHub repo, or leave it empty and upload `ml/data/split/train.csv` and `test.csv` when asked.
4. Run all cells. Download `metrics_<model>.json` and `confusion_matrix_<model>.png` from the Files panel.

## API

| Method | Path | Body / response |
|---|---|---|
| POST | `/api/analyze` | Body: `{text}`, trimmed, 1–2000 characters. Returns `{verdict, scamProbability, category, segments[{text, flagged, weight}], explanation{summary, redFlags, whatToDo}, explanationSource}`. `explanationSource` is `llm`, `template` or `fixed`. Limited to 30 requests per minute per IP. |
| POST | `/api/feedback` | Body: `{text, verdict, predictedLabel, isCorrect, correctLabel}`. Digits are replaced with 0 before saving. Returns 503 if the database is down. |
| GET | `/api/model-info` | Returns the contents of `metrics.json`. |
| GET | `/api/health` | Returns `{status, modelLoaded, database}`. |

Privacy: message text is never logged. Checked messages are not stored. Only feedback is saved, with every digit hidden.
