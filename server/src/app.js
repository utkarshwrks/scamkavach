import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { analyzeMessage } from './analyze.js';
import { loadModel } from './classifier.js';
import { LABELS, MAX_TEXT_CHARS, RATE_LIMIT } from './config.js';
import { Feedback, hideDigits, isDbReady } from './db.js';
import { explain } from './explain.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const MODEL_DIR = path.join(here, '..', 'model');
const CLIENT_DIST = path.join(here, '..', '..', 'client', 'dist');

function readModelFiles() {
  let model = null;
  let metrics = null;
  try {
    model = loadModel(path.join(MODEL_DIR, 'model.json'));
    console.log(`[model] loaded: ${model.vocabulary.length} features, trained ${model.trainedAt}`);
  } catch (err) {
    console.error(`[model] could not load model.json (${err.code || err.message}); /api/analyze will return 503`);
  }
  try {
    metrics = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'metrics.json'), 'utf8'));
  } catch {
    console.error('[model] could not load metrics.json; /api/model-info will return 503');
  }
  return { model, metrics };
}

export function createApp({ model, metrics } = readModelFiles()) {
  const app = express();
  app.set('trust proxy', 1); // Render's proxy: use the real client IP for rate limiting
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        // Google Fonts are already allowed by helmet's defaults (style-src/font-src https:).
        // Only upgrade to https in production, so `npm start` on http://localhost works.
        directives: { upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null },
      },
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  const api = express.Router();

  const analyzeLimiter = rateLimit({
    windowMs: RATE_LIMIT.windowMs,
    limit: RATE_LIMIT.maxAnalyzePerWindow,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many checks from your network. Please wait a minute and try again.', code: 'rate_limited' },
  });

  api.post('/analyze', analyzeLimiter, async (req, res) => {
    const raw = req.body?.text;
    if (typeof raw !== 'string') return res.status(400).json({ error: 'Send the message as {"text": "..."}.', code: 'bad_request' });
    const text = raw.trim();
    if (!text) return res.status(400).json({ error: 'Please paste a message first.', code: 'empty' });
    if (text.length > MAX_TEXT_CHARS) {
      return res.status(400).json({ error: `Message is too long (max ${MAX_TEXT_CHARS} characters).`, code: 'too_long' });
    }
    if (!model) return res.status(503).json({ error: 'The model is not loaded on the server. Run the training script and redeploy.', code: 'no_model' });

    const analysis = analyzeMessage(model, text);
    const { explanation, explanationSource } = await explain(analysis, text);
    res.json({
      verdict: analysis.verdict,
      scamProbability: analysis.scamProbability,
      category: analysis.category,
      segments: analysis.segments,
      explanation,
      explanationSource,
    });
  });

  api.post('/feedback', async (req, res) => {
    const { text, verdict, predictedLabel = null, isCorrect, correctLabel = null } = req.body || {};
    const validLabel = (l) => l === null || LABELS.includes(l);
    const ok =
      typeof text === 'string' &&
      text.trim() &&
      text.length <= MAX_TEXT_CHARS &&
      ['scam', 'suspicious', 'clear', 'uncertain'].includes(verdict) &&
      typeof isCorrect === 'boolean' &&
      validLabel(predictedLabel) &&
      validLabel(correctLabel) &&
      (isCorrect || correctLabel !== null);
    if (!ok) return res.status(400).json({ error: 'Invalid feedback.', code: 'bad_request' });
    if (!isDbReady()) {
      return res.status(503).json({ error: 'Feedback can’t be saved right now, but the check above still works. Thank you!', code: 'db_unavailable' });
    }
    try {
      await Feedback.create({
        text: hideDigits(text.trim()),
        verdict,
        predictedLabel,
        isCorrect,
        correctLabel: isCorrect ? null : correctLabel,
        modelTrainedAt: model?.trainedAt,
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error(`[feedback] save failed: ${err.name}`);
      res.status(503).json({ error: 'Feedback can’t be saved right now. Please try again later.', code: 'db_unavailable' });
    }
  });

  api.get('/model-info', (req, res) => {
    if (!metrics) return res.status(503).json({ error: 'Model metrics are not available.', code: 'no_model' });
    res.json(metrics);
  });

  api.get('/health', (req, res) => {
    res.json({ status: 'ok', modelLoaded: Boolean(model), database: isDbReady() ? 'connected' : 'disconnected' });
  });

  app.use('/api', api);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found', code: 'not_found' }));

  // The built React app, from the same origin (no CORS needed).
  const indexHtml = path.join(CLIENT_DIST, 'index.html');
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1y', immutable: true }));
  // SPA fallback as a final middleware (a '*' route string breaks in Express 5).
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (!fs.existsSync(indexHtml)) return res.status(404).type('text').send('Client not built. Run `npm run build` at the repo root.');
    res.set('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });

  // Errors (bad JSON, body over 10kb, anything unexpected). Never logs the request body.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Message is too long.', code: 'too_long' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.', code: 'bad_request' });
    console.error(`[error] ${req.method} ${req.path}: ${err.message}`);
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.', code: 'server_error' });
  });

  return app;
}
