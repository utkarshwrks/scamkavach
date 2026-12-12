import { useEffect, useState } from 'react';
import { getModelInfo } from '../lib.js';

// Edit these two before your demo.
const STUDENT_NAME = '[YOUR NAME]';
const COLLEGE_NAME = '[COLLEGE NAME]';

const STEPS = [
  ['Read', 'The message is split into words, links and numbers, in Hindi, English or both.'],
  ['Score', 'A model trained on labelled messages (TF-IDF + logistic regression) gives the scam likelihood and type.'],
  ['Explain', 'An AI writes the explanation in simple Hinglish. It cannot change the verdict.'],
];

const pct = (x) => `${(x * 100).toFixed(1)}%`;

export default function Footer() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    getModelInfo().then(setInfo, () => setInfo(null));
  }, []);

  return (
    <footer className="border-t border-line bg-paper-deep/60">
      <div className="mx-auto w-full max-w-[680px] px-4 py-10 sm:px-6">
        <h2 className="font-display text-xl font-semibold">How it works</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <p className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border border-ink/30 text-sm">
                  {i + 1}
                </span>
                {title}
              </p>
              <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>

        {info && (
          <div className="mt-8 rounded-xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium">Current model</h3>
              {info.rows?.bySource?.collected === 0 && (
                <span className="rounded-full border border-warn/30 bg-warn-bg px-3 py-0.5 text-sm text-warn">Seed model: trained on synthetic examples</span>
              )}
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
              <Stat label="Messages trained on" value={info.rows?.train?.toLocaleString('en-IN')} />
              <Stat label="Accuracy" value={pct(info.accuracy)} />
              <Stat label="Macro-F1" value={info.macroF1?.toFixed(2)} />
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Measured on {info.rows?.test} held-out {info.testSetSource === 'collected' ? 'real' : info.testSetSource} messages. Last trained{' '}
              {new Date(info.trainedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
            </p>
          </div>
        )}

        <p className="mt-8 text-sm leading-relaxed text-ink-soft">
          Lost money to a scam? Call <strong className="font-semibold text-ink">1930</strong> or file a complaint at cybercrime.gov.in. Report suspicious
          messages on Chakshu at sancharsaathi.gov.in. Messages you check are not stored unless you send feedback.
        </p>
        <p className="mt-4 text-sm text-ink-soft">
          Minor project by {STUDENT_NAME}, {COLLEGE_NAME}
        </p>
      </div>
    </footer>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg bg-paper/70 px-2 py-2.5">
      <dt className="text-xs leading-tight text-ink-soft">{label}</dt>
      <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{value ?? '–'}</dd>
    </div>
  );
}
