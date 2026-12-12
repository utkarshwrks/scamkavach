import { useEffect, useRef, useState } from 'react';
import Footer from './components/Footer.jsx';
import InputCard from './components/InputCard.jsx';
import ResultCard from './components/ResultCard.jsx';
import { ErrorBox, ResultSkeleton } from './components/States.jsx';
import { analyze, pingHealth, prefersReducedMotion } from './lib.js';

const WAKE_NOTICE_MS = 4000;
const HEALTH_PING_MS = 10 * 60 * 1000;

export default function App() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [checkedText, setCheckedText] = useState('');
  const [error, setError] = useState(null);
  const [slow, setSlow] = useState(false);
  const resultRef = useRef(null);
  const requestId = useRef(0);

  // Keep the free server awake while the page is open (it sleeps after 15 idle minutes).
  useEffect(() => {
    const id = setInterval(pingHealth, HEALTH_PING_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (status === 'idle') return;
    resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (status === 'done') resultRef.current?.querySelector('[data-result-heading]')?.focus({ preventScroll: true });
  }, [status]);

  async function check() {
    const message = text.trim();
    if (!message) return;
    const id = ++requestId.current;
    setStatus('loading');
    setError(null);
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), WAKE_NOTICE_MS);
    try {
      const data = await analyze(message);
      if (id !== requestId.current) return;
      setResult(data);
      setCheckedText(message);
      setStatus('done');
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
      setStatus('error');
    } finally {
      clearTimeout(timer);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="h-1.5 bg-ink" aria-hidden="true" />
      <main className="mx-auto w-full max-w-[680px] flex-1 px-4 pt-7 pb-12 sm:px-6 sm:pt-12">
        <header className="border-b-[3px] border-double border-ink pb-4">
          <div className="flex items-end justify-between gap-4">
            <h1 className="font-display text-[2rem] leading-none font-bold tracking-tight sm:text-[2.4rem]">ScamKavach</h1>
            <p className="pb-0.5 font-display text-lg font-semibold text-ink-soft" lang="hi">
              स्कैम कवच
            </p>
          </div>
        </header>
        <p className="mt-4 text-[1.05rem] leading-relaxed">
          Got a strange WhatsApp or SMS? Paste it below. We’ll tell you if it looks like a scam, which words gave it away, and what to do next.
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          Works with Hindi, English and Hinglish, in Roman or <span lang="hi">देवनागरी</span>.
        </p>

        <InputCard text={text} onChange={setText} onSubmit={check} loading={status === 'loading'} />

        <section ref={resultRef} aria-live="polite" aria-busy={status === 'loading'} className="mt-6 scroll-mt-4">
          {status === 'loading' && <ResultSkeleton slow={slow} />}
          {status === 'error' && <ErrorBox error={error} onRetry={check} />}
          {status === 'done' && result && <ResultCard key={checkedText + result.scamProbability} result={result} text={checkedText} />}
        </section>
      </main>
      <Footer />
    </div>
  );
}
