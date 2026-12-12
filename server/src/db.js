// MongoDB is optional at runtime: analysis works without it, only feedback needs it.
import mongoose from 'mongoose';
import { LABELS } from './config.js';

// Fail fast instead of queueing writes while disconnected.
mongoose.set('bufferCommands', false);

const feedbackSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 2000 }, // digits already replaced with 0
    verdict: { type: String, enum: ['scam', 'suspicious', 'clear', 'uncertain'], required: true },
    predictedLabel: { type: String, enum: [...LABELS, null], default: null },
    isCorrect: { type: Boolean, required: true },
    correctLabel: { type: String, enum: [...LABELS, null], default: null },
    modelTrainedAt: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Feedback = mongoose.model('Feedback', feedbackSchema);

export const isDbReady = () => mongoose.connection.readyState === 1;

/** Replace every digit with 0 so phone numbers, account numbers and OTPs are never stored. */
export const hideDigits = (text) => text.replace(/\p{Nd}/gu, '0');

/** Connect without blocking startup; retry with backoff if Atlas is unreachable. */
export function connectInBackground(uri) {
  if (!uri) {
    console.warn('[db] MONGODB_URI not set: feedback is disabled, analysis still works.');
    return;
  }
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected'));
  mongoose.connection.on('reconnected', () => console.log('[db] reconnected'));
  const attempt = async (delayMs) => {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
      console.log('[db] connected');
    } catch (err) {
      console.warn(`[db] connection failed (${err.name}); retrying in ${delayMs / 1000}s`);
      setTimeout(() => attempt(Math.min(delayMs * 2, 300_000)), delayMs).unref();
    }
  };
  attempt(15_000);
}
