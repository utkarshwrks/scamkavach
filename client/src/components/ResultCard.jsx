import { CircleCheck, CircleQuestionMark, Info, OctagonExclamationPoint, TriangleExclamationPoint } from 'lucide-react';
import { CATEGORY_NAMES } from '../lib.js';
import Feedback from './Feedback.jsx';

const VERDICTS = {
  scam: { label: 'Likely a scam', Icon: OctagonExclamationPoint, text: 'text-scam', bg: 'bg-scam-bg', border: 'border-scam/25', bar: 'bg-scam' },
  suspicious: { label: 'Looks suspicious', Icon: TriangleExclamationPoint, text: 'text-warn', bg: 'bg-warn-bg', border: 'border-warn/25', bar: 'bg-warn' },
  clear: { label: 'No scam signs found', Icon: CircleCheck, text: 'text-ok', bg: 'bg-ok-bg', border: 'border-ok/25', bar: 'bg-ok' },
  uncertain: { label: 'Not enough to judge', Icon: CircleQuestionMark, text: 'text-ink', bg: 'bg-paper', border: 'border-line', bar: 'bg-ink-soft' },
};

const SOURCE_NOTE = {
  llm: 'Verdict by our trained model · explanation written by AI',
  template: 'Verdict by our trained model · standard explanation for this scam type',
  fixed: 'Verdict by our trained model',
};

export default function ResultCard({ result, text }) {
  const v = VERDICTS[result.verdict] || VERDICTS.uncertain;
  const isAlert = result.verdict === 'scam' || result.verdict === 'suspicious';
  // Shown between 1% and 99%: the model is never certain, so it should never read 0% or 100%.
  const percent = Math.min(99, Math.max(1, Math.round(result.scamProbability * 100)));
  const { summary, redFlags = [], whatToDo = [] } = result.explanation || {};
  const hasFlags = result.segments.some((s) => s.flagged);

  return (
    <article className="fade-up overflow-hidden rounded-2xl border border-line bg-white">
      {/* Verdict banner */}
      <div className={`border-b ${v.border} ${v.bg} p-4 sm:p-6`}>
        <div className="flex items-start gap-3">
          <v.Icon aria-hidden="true" className={`mt-0.5 size-8 shrink-0 ${v.text}`} strokeWidth={2.2} />
          <div className="min-w-0 flex-1">
            <h2 data-result-heading tabIndex={-1} className={`font-display text-[1.6rem] leading-tight font-bold ${v.text} focus:outline-none`}>
              {v.label}
            </h2>
            {isAlert && (
              <p className="mt-2">
                <span className="sr-only">Type: </span>
                <span className="inline-block rounded-full border border-ink/15 bg-white px-3 py-0.5 text-sm font-medium text-ink">
                  {CATEGORY_NAMES[result.category] || result.category}
                </span>
              </p>
            )}
          </div>
        </div>
        {result.verdict !== 'uncertain' && (
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span id="likelihood-label" className="text-ink-soft">
                Scam likelihood
              </span>
              <span className="font-semibold text-ink tabular-nums">{percent}%</span>
            </div>
            <div
              role="meter"
              aria-labelledby="likelihood-label"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-valuetext={`${percent} percent`}
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10"
            >
              <div className={`h-full rounded-full ${v.bar}`} style={{ width: `${Math.max(percent, 2)}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-6 p-4 sm:p-6">
        {/* The message, with flagged words highlighted */}
        <div>
          <h3 className="text-sm font-medium text-ink-soft">Your message</h3>
          <div className="mt-2 rounded-2xl rounded-tl-md border border-line bg-paper/60 px-4 py-3 text-[1.05rem] leading-[1.85] break-words whitespace-pre-wrap text-ink">
            <MessageSegments segments={result.segments} />
          </div>
          {hasFlags && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
              <span aria-hidden="true" className="hl inline-block h-3.5 w-6 rounded-sm" style={{ '--w': 0.7, animation: 'none' }} />
              Highlighted words pushed the verdict towards scam. Darker means stronger.
            </p>
          )}
        </div>

        {/* Why */}
        {summary && (
          <div>
            <h3 className="font-display text-lg font-semibold">Why</h3>
            <p className="mt-1.5 leading-relaxed">{summary}</p>
            {redFlags.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {redFlags.map((f, i) => (
                  <li key={i} className="flex gap-2.5 leading-relaxed">
                    <span aria-hidden="true" className={`mt-[0.6em] size-1.5 shrink-0 rounded-full ${v.bar}`} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* What to do now */}
        {whatToDo.length > 0 && (
          <div>
            <h3 className="font-display text-lg font-semibold">What to do now</h3>
            <ol className="mt-2 space-y-2">
              {whatToDo.map((step, i) => (
                <li key={i} className="flex gap-3 leading-relaxed">
                  <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-paper">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            {isAlert && (
              <p className="mt-4 flex gap-2.5 rounded-xl border border-line bg-paper/60 p-3.5 text-[0.95rem] leading-relaxed text-ink">
                <Info aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-ink-soft" />
                <span>
                  Agar message kisi asli company ka lagta hai, toh bhi uska button ya link mat dabao. Us company ki official app ya website khud kholke check karo.
                </span>
              </p>
            )}
          </div>
        )}

        {result.verdict === 'clear' && (
          <p className="flex gap-2.5 rounded-xl border border-line bg-paper/60 p-3.5 text-[0.95rem] leading-relaxed text-ink">
            <Info aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-ink-soft" />
            <span>
              This is not a guarantee that the message is safe. We only read the text: we can’t see who sent it or where a button leads, so don’t tap
              buttons or links in messages you didn’t expect. Never share an OTP, PIN or card number with anyone, even if they say they are from your bank.
            </span>
          </p>
        )}

        <p className="text-xs text-ink-soft">{SOURCE_NOTE[result.explanationSource] || SOURCE_NOTE.fixed}</p>
      </div>

      <Feedback result={result} text={text} />
    </article>
  );
}

function MessageSegments({ segments }) {
  let flaggedIndex = 0;
  return segments.map((s, i) => {
    if (!s.flagged) return <span key={i}>{s.text}</span>;
    const delay = flaggedIndex++ * 70;
    return (
      <mark key={i} className="hl" style={{ '--w': s.weight, animationDelay: `${150 + delay}ms` }}>
        {s.text}
      </mark>
    );
  });
}
