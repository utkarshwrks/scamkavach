// npm run export-feedback
// Writes saved feedback to ml/review/feedback.csv in the training format (text,label,source).
// The training script does NOT read this file: review the rows, remove names, and move the
// good ones into ml/data/collected.csv yourself.
import '../src/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { Feedback } from '../src/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.join(here, '..', '..', 'ml', 'review', 'feedback.csv');

const csvField = (s) => `"${String(s).replace(/"/g, '""')}"`;

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not set. Put it in server/.env (see server/.env.example).');
  process.exit(1);
}

await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
const docs = await Feedback.find().sort({ createdAt: 1 }).lean();

let skipped = 0;
const lines = ['text,label,source'];
for (const d of docs) {
  // If the user said the verdict was right, the label is what we predicted; otherwise what they chose.
  const label = d.isCorrect ? d.predictedLabel : d.correctLabel;
  if (!label) {
    skipped++; // e.g. "Yes" on an "uncertain" verdict tells us nothing about the label
    continue;
  }
  lines.push([csvField(d.text), label, 'collected'].join(','));
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(`Wrote ${lines.length - 1} rows to ${path.relative(process.cwd(), outFile)} (${skipped} skipped without a label).`);
await mongoose.disconnect();
