import { LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { MAX_CHARS, SAMPLES } from '../lib.js';

export default function InputCard({ text, onChange, onSubmit, loading }) {
  const id = useId();
  const [emptyError, setEmptyError] = useState(false);

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) {
      setEmptyError(true);
      document.getElementById(`${id}-msg`)?.focus();
      return;
    }
    onSubmit();
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 rounded-md border border-line bg-white">
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <label htmlFor={`${id}-msg`} className="eyebrow">
          Paste the message here
        </label>
        <textarea
          id={`${id}-msg`}
          value={text}
          maxLength={MAX_CHARS}
          rows={6}
          placeholder="Dear customer, aapka account aaj block ho jayega…"
          aria-describedby={`${id}-count${emptyError ? ` ${id}-err` : ''}`}
          aria-invalid={emptyError || undefined}
          onChange={(e) => {
            onChange(e.target.value);
            if (emptyError) setEmptyError(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          className="ruled mt-2 block min-h-[12rem] w-full resize-y rounded-sm border border-line px-3.5 py-2.5 text-[1.05rem] text-ink placeholder:text-ink-soft/60 focus:border-ink focus:outline-none focus-visible:outline-none"
        />
        <div className="mt-1.5 flex items-start justify-between gap-3 text-sm">
          <p id={`${id}-err`} className="font-medium text-scam" role={emptyError ? 'alert' : undefined}>
            {emptyError ? 'Please paste a message first.' : ''}
          </p>
          <p id={`${id}-count`} className="shrink-0 text-ink-soft tabular-nums">
            {text.length.toLocaleString('en-IN')} / {MAX_CHARS.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.95rem]">
          <span id={`${id}-samples`} className="mr-1 text-ink-soft">
            Or try an example:
          </span>
          <span role="group" aria-labelledby={`${id}-samples`} className="contents">
            {SAMPLES.map((s) => (
              <span key={s.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    onChange(s.text);
                    setEmptyError(false);
                  }}
                  className="min-h-11 px-1 font-medium text-ink underline decoration-rule decoration-2 underline-offset-4 hover:decoration-ink"
                >
                  {s.label}
                </button>
              </span>
            ))}
          </span>
        </div>
      </div>

      <div className="mt-3 border-t border-line bg-paper/50 p-4 sm:px-5">
        <button
          type="submit"
          disabled={loading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-ink px-5 font-display text-lg font-semibold text-paper transition-colors hover:bg-[#13203a] disabled:cursor-wait disabled:opacity-85"
        >
          {loading ? (
            <>
              <LoaderCircle aria-hidden="true" className="spin size-5" />
              Checking…
            </>
          ) : (
            'Check message'
          )}
        </button>
      </div>
    </form>
  );
}
