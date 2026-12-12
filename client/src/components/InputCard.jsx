import { ArrowRight, LoaderCircle } from 'lucide-react';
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
    <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgb(27_42_65/0.04)] sm:p-6">
      <label htmlFor={`${id}-msg`} className="block font-medium text-ink">
        Paste the message here
      </label>
      <textarea
        id={`${id}-msg`}
        value={text}
        maxLength={MAX_CHARS}
        rows={6}
        placeholder="e.g. Dear customer, aapka account aaj block ho jayega…"
        aria-describedby={`${id}-count${emptyError ? ` ${id}-err` : ''}`}
        aria-invalid={emptyError || undefined}
        onChange={(e) => {
          onChange(e.target.value);
          if (emptyError) setEmptyError(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
        }}
        className="mt-2 block min-h-40 w-full resize-y rounded-xl border border-line bg-paper/40 px-3.5 py-3 text-[1.05rem] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-ink focus:bg-white focus:outline-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ink/20"
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-sm">
        <p id={`${id}-err`} className="font-medium text-scam" role={emptyError ? 'alert' : undefined}>
          {emptyError ? 'Please paste a message first.' : ''}
        </p>
        <p id={`${id}-count`} className="shrink-0 text-ink-soft tabular-nums">
          {text.length.toLocaleString('en-IN')} / {MAX_CHARS.toLocaleString('en-IN')}
        </p>
      </div>

      <div className="mt-3">
        <p id={`${id}-samples`} className="text-sm text-ink-soft">
          No message handy? Try a sample:
        </p>
        <div role="group" aria-labelledby={`${id}-samples`} className="mt-2 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onChange(s.text);
                setEmptyError(false);
              }}
              className="min-h-11 rounded-full border border-line bg-paper px-4 text-[0.95rem] text-ink transition-colors hover:border-ink/40 hover:bg-paper-deep"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 font-display text-lg font-semibold text-paper transition-colors hover:bg-[#13203a] disabled:cursor-wait disabled:opacity-85"
      >
        {loading ? (
          <>
            <LoaderCircle aria-hidden="true" className="spin size-5" />
            Checking…
          </>
        ) : (
          <>
            Check message
            <ArrowRight aria-hidden="true" className="size-5" />
          </>
        )}
      </button>
    </form>
  );
}
