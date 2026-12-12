import { LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { CATEGORY_NAMES, LABEL_ORDER, sendFeedback } from '../lib.js';

// What the model said, as a training label.
function predictedLabelOf(result) {
  if (result.verdict === 'scam' || result.verdict === 'suspicious') return result.category;
  if (result.verdict === 'clear') return 'safe';
  return null; // "uncertain" made no prediction
}

const box = 'min-h-11 rounded-sm border px-4 font-medium disabled:opacity-60';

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
      <div className="border-t border-dashed border-rule px-4 py-4 sm:px-5" role="status">
        <p className="font-medium">Thank you. Your answer has been recorded and helps the model learn.</p>
      </div>
    );
  }

  const sending = stage === 'sending';
  return (
    <div className="border-t border-dashed border-rule px-4 py-4 sm:px-5">
      {!uncertain && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p id={`${id}-q`} className="font-medium">
            Was this right?
          </p>
          <div role="group" aria-labelledby={`${id}-q`} className="flex gap-2">
            <button type="button" disabled={sending} onClick={() => send(true)} className={`${box} min-w-16 border-ink/30 hover:border-ink`}>
              Yes
            </button>
            <button
              type="button"
              disabled={sending}
              aria-expanded={stage === 'choosing'}
              aria-controls={`${id}-labels`}
              onClick={() => setStage('choosing')}
              className={`${box} min-w-16 ${stage === 'choosing' ? 'border-ink bg-ink text-paper' : 'border-ink/30 hover:border-ink'}`}
            >
              No
            </button>
          </div>
        </div>
      )}

      {(stage === 'choosing' || (sending && choice)) && (
        <fieldset id={`${id}-labels`} className={uncertain ? '' : 'mt-4'}>
          <legend className="font-medium">{uncertain ? 'Help the model learn: what kind of message is this?' : 'What is it actually?'}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {LABEL_ORDER.map((label) => (
              <label
                key={label}
                className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm border px-3 text-[0.95rem] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${
                  choice === label ? 'border-ink bg-paper font-medium' : 'border-line hover:border-ink/40'
                }`}
              >
                <input type="radio" name={`${id}-label`} value={label} checked={choice === label} onChange={() => setChoice(label)} className="size-4 accent-ink" />
                {CATEGORY_NAMES[label]}
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!choice || sending}
            onClick={() => send(false, choice)}
            className={`${box} mt-3 inline-flex items-center gap-2 border-ink bg-ink px-5 text-paper disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {sending && <LoaderCircle aria-hidden="true" className="spin size-4" />}
            Send answer
          </button>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-scam">
          {error}
        </p>
      )}
      <p className="mt-3 text-sm text-ink-soft">Sending an answer saves this message with every number hidden (98765 becomes 00000).</p>
    </div>
  );
}
