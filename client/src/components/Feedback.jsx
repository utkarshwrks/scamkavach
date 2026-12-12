import { Check, LoaderCircle, Lock } from 'lucide-react';
import { useId, useState } from 'react';
import { CATEGORY_NAMES, LABEL_ORDER, sendFeedback } from '../lib.js';

// What the model said, as a training label.
function predictedLabelOf(result) {
  if (result.verdict === 'scam' || result.verdict === 'suspicious') return result.category;
  if (result.verdict === 'clear') return 'safe';
  return null; // "uncertain" made no prediction
}

export default function Feedback({ result, text }) {
  const id = useId();
  const uncertain = result.verdict === 'uncertain';
  const [stage, setStage] = useState(uncertain ? 'choosing' : 'asking'); // asking | choosing | sending | sent
  const [choice, setChoice] = useState(null);
  const [error, setError] = useState('');

  async function send(isCorrect, correctLabel = null) {
    setStage('sending');
    setError('');
    try {
      await sendFeedback({ text, verdict: result.verdict, predictedLabel: predictedLabelOf(result), isCorrect, correctLabel });
      setStage('sent');
    } catch (err) {
      setError(err.message);
      setStage(isCorrect ? 'asking' : 'choosing');
    }
  }

  if (stage === 'sent') {
    return (
      <div className="flex items-center gap-2 border-t border-line bg-paper/50 px-4 py-4 text-ink sm:px-6" role="status">
        <Check aria-hidden="true" className="size-5 text-ok" />
        Thank you. Your feedback helps the model learn.
      </div>
    );
  }

  const sending = stage === 'sending';
  return (
    <div className="border-t border-line bg-paper/50 px-4 py-4 sm:px-6">
      {!uncertain && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p id={`${id}-q`} className="font-medium">
            Was this right?
          </p>
          <div role="group" aria-labelledby={`${id}-q`} className="flex gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => send(true)}
              className="min-h-11 min-w-16 rounded-lg border border-line bg-white px-4 font-medium hover:border-ink/40 disabled:opacity-60"
            >
              Yes
            </button>
            <button
              type="button"
              disabled={sending}
              aria-expanded={stage === 'choosing'}
              aria-controls={`${id}-labels`}
              onClick={() => setStage('choosing')}
              className={`min-h-11 min-w-16 rounded-lg border px-4 font-medium disabled:opacity-60 ${
                stage === 'choosing' ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink/40'
              }`}
            >
              No
            </button>
          </div>
        </div>
      )}

      {(stage === 'choosing' || (sending && choice)) && (
        <fieldset id={`${id}-labels`} className="mt-3 first:mt-0">
          <legend className="font-medium">{uncertain ? 'Help the model learn: what kind of message is this?' : 'What is it actually?'}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LABEL_ORDER.map((label) => (
              <label
                key={label}
                className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[0.95rem] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${
                  choice === label ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink/40'
                }`}
              >
                <input type="radio" name={`${id}-label`} value={label} checked={choice === label} onChange={() => setChoice(label)} className="sr-only" />
                {CATEGORY_NAMES[label]}
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!choice || sending}
            onClick={() => send(false, choice)}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-ink px-5 font-medium text-paper disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending && <LoaderCircle aria-hidden="true" className="spin size-4" />}
            Send feedback
          </button>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-scam">
          {error}
        </p>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-sm text-ink-soft">
        <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Sending feedback saves this message with all numbers hidden (98765 becomes 00000).
      </p>
    </div>
  );
}
