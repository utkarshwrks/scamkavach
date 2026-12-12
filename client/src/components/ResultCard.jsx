import { CircleCheck, CircleQuestionMark, OctagonExclamationPoint, TriangleExclamationPoint } from 'lucide-react';
import { CATEGORY_NAMES } from '../lib.js';
import Feedback from './Feedback.jsx';

const VERDICTS = {
  scam: { label: 'Likely a scam', Icon: OctagonExclamationPoint, text: 'text-scam', bg: 'bg-scam-bg', tick: 'bg-scam' },
  suspicious: { label: 'Looks suspicious', Icon: TriangleExclamationPoint, text: 'text-warn', bg: 'bg-warn-bg', tick: 'bg-warn' },
  clear: { label: 'No scam signs found', Icon: CircleCheck, text: 'text-ok', bg: 'bg-ok-bg', tick: 'bg-ok' },
  uncertain: { label: 'Not enough to judge', Icon: CircleQuestionMark, text: 'text-ink-soft', bg: 'bg-paper', tick: 'bg-ink-soft' },
};

const SOURCE_NOTE = {
  llm: 'Verdict: our trained model. Explanation: written by AI.',
  template: 'Verdict: our trained model. Explanation: standard advice for this scam type.',
  fixed: 'Verdict: our trained model.',
};

const TICKS = 20;

export default function ResultCard({ result, text }) {
  const v = VERDICTS[result.verdict] || VERDICTS.uncertain;
  const isAlert = result.verdict === 'scam' || result.verdict === 'suspicious';
  // Shown between 1% and 99%: the model is never certain, so it should never read 0% or 100%.
  const percent = Math.min(99, Math.max(1, Math.round(result.scamProbability * 100)));
  const filled = Math.round((percent / 100) * TICKS);
  const { summary, redFlags = [], whatToDo = [] } = result.explanation || {};
  const hasFlags = result.segments.some((s) => s.flagged);

  return (
    <article className="fade-up rounded-md border border-line bg-white">
      {/* Verdict */}
      <div className={`${v.bg} border-b border-line px-4 pt-5 pb-4 sm:px-5`}>
        <p className="eyebrow">Result</p>
        <h2 data-result-heading tabIndex={-1} className={`stamp stamp-in mt-2 text-[1.1rem] whitespace-nowrap sm:text-2xl ${v.text} focus:outline-none`}>
          <v.Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.4} />
          {v.label}
        </h2>

        <dl className="mt-4 space-y-1.5 text-[0.95rem]">
          {isAlert && (
            <div className="flex items-baseline gap-2">
              <dt className="text-ink-soft">Type</dt>
              <span aria-hidden="true" className="leader" />
              <dd className="font-semibold">{CATEGORY_NAMES[result.category] || result.category}</dd>
            </div>
          )}
          {result.verdict !== 'uncertain' && (
            <div className="flex items-baseline gap-2">
              <dt id="likelihood-label" className="text-ink-soft">
                Scam likelihood
              </dt>
              <span aria-hidden="true" className="leader" />
              <dd className="font-display font-bold tabular-nums">{percent}%</dd>
            </div>
          )}
        </dl>
        {result.verdict !== 'uncertain' && (
          <div
            role="meter"
            aria-labelledby="likelihood-label"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${percent} percent`}
            className="mt-2 flex gap-[3px]"
          >
            {Array.from({ length: TICKS }, (_, i) => (
              <span key={i} className={`h-2.5 flex-1 ${i < filled ? v.tick : 'bg-ink/10'}`} />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6 px-4 py-5 sm:px-5">
        {/* The message as checked, with flagged words highlighted */}
        <div>
          <h3 className="eyebrow">Message checked</h3>
          <div className="mt-2 border border-dashed border-rule bg-[#fffdf9] px-4 py-3 text-[1.05rem] leading-[1.85] break-words whitespace-pre-wrap">
            <MessageSegments segments={result.segments} />
          </div>
          {hasFlags && (
            <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
              <span aria-hidden="true" className="hl inline-block h-3.5 w-7" style={{ '--w': 0.7, animation: 'none' }} />
              Marked words pushed the verdict towards scam. Darker means stronger.
            </p>
          )}
        </div>

        {summary && (
          <div>
            <h3 className="eyebrow">Why</h3>
            <p className="mt-2 leading-relaxed">{summary}</p>
            {redFlags.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {redFlags.map((f, i) => (
                  <li key={i} className="flex gap-3 py-2 leading-relaxed">
                    <span aria-hidden="true" className={`font-display font-bold ${v.text}`}>
                      —
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {whatToDo.length > 0 && (
          <div>
            <h3 className="eyebrow">What to do now</h3>
            <ol className="mt-2 divide-y divide-line border-y border-line">
              {whatToDo.map((step, i) => (
                <li key={i} className="flex gap-3 py-2 leading-relaxed">
                  <span aria-hidden="true" className="w-5 shrink-0 font-display font-bold tabular-nums text-ink-soft">
                    {i + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            {isAlert && (
              <p className="mt-4 border-l-[3px] border-ink pl-3 text-[0.95rem] leading-relaxed">
                Agar message kisi asli company ka lagta hai, toh bhi uska button ya link mat dabao. Us company ki official app ya website khud kholke
                check karo.
              </p>
            )}
          </div>
        )}

        {result.verdict === 'clear' && (
          <p className="border-l-[3px] border-ink pl-3 text-[0.95rem] leading-relaxed">
            <strong className="font-semibold">This is not a guarantee.</strong> We only read the text: we can’t see who sent it or where a button leads,
            so don’t tap buttons or links in messages you didn’t expect. Never share an OTP, PIN or card number with anyone, even if they say they are
            from your bank.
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
      <mark key={i} className="hl" style={{ '--w': s.weight, animationDelay: `${250 + delay}ms` }}>
        {s.text}
      </mark>
    );
  });
}
