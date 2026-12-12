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
    if (status === 'done' || status === 'error' || status === 'loading') {
      resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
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
      <main className="mx-auto w-full max-w-[680px] flex-1 px-4 pt-8 pb-12 sm:px-6 sm:pt-14">
        <header className="mb-6 sm:mb-8">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-ink font-display text-lg font-bold text-paper">
              क
            </span>
            <h1 className="font-display text-[1.75rem] leading-none font-bold tracking-tight sm:text-[2rem]">ScamKavach</h1>
          </div>
          <p className="mt-3 text-[1.05rem] leading-relaxed text-ink-soft">
            Paste a WhatsApp or SMS message. We’ll tell you if it looks like a scam, which words gave it away, and what to do next.{' '}
            <span className="whitespace-nowrap">Hindi, English ya Hinglish, sab chalega.</span>
          </p>
        </header>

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
