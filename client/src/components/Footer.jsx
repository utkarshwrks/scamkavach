import { useEffect, useState } from 'react';
import { getModelInfo } from '../lib.js';

const STUDENT_NAME = 'Divya Kushwaha';
const COLLEGE_NAME = 'Gyan Ganga Institute of Technology and Sciences, Jabalpur';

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
    <footer className="border-t-[3px] border-double border-ink bg-paper-deep/50">
      <div className="mx-auto w-full max-w-[680px] px-4 py-10 sm:px-6">
        <h2 className="eyebrow">How it works</h2>
        <ol className="mt-4 grid gap-5 sm:grid-cols-3 sm:gap-6">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="border-t border-ink pt-3">
              <p className="font-display text-sm font-bold text-ink-soft tabular-nums">0{i + 1}</p>
              <p className="mt-0.5 font-display text-lg font-semibold">{title}</p>
              <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>

        {info && (
          <div className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="eyebrow">Current model</h2>
              {info.rows?.bySource?.collected === 0 && (
                <span className="border border-warn px-2 py-0.5 font-display text-xs font-semibold tracking-wide text-warn uppercase">
                  Seed model: trained on synthetic examples
                </span>
              )}
            </div>
            <dl className="mt-3 space-y-2 text-[0.95rem]">
              <Row label="Messages trained on" value={info.rows?.train?.toLocaleString('en-IN')} />
              <Row label="Accuracy" value={pct(info.accuracy)} />
              <Row label="Macro-F1" value={info.macroF1?.toFixed(2)} />
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Measured on {info.rows?.test} held-out {info.testSetSource === 'collected' ? 'real' : info.testSetSource} messages. Last trained{' '}
              {new Date(info.trainedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
            </p>
          </div>
        )}

        <div className="mt-10 border-t border-rule pt-5 text-sm leading-relaxed text-ink-soft">
          <p>
            Lost money to a scam? Call <strong className="font-semibold text-ink">1930</strong> or file a complaint at cybercrime.gov.in. Report
            suspicious messages on Chakshu at sancharsaathi.gov.in.
          </p>
          <p className="mt-2">Messages you check are not stored unless you send an answer.</p>
          <p className="mt-4 text-ink">
            Minor project by <span className="font-semibold">{STUDENT_NAME}</span>, {COLLEGE_NAME}
          </p>
        </div>
      </div>
    </footer>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-ink-soft">{label}</dt>
      <span aria-hidden="true" className="leader" />
      <dd className="font-display text-lg font-semibold tabular-nums">{value ?? '–'}</dd>
    </div>
  );
}
