import { CircleAlert, RotateCcw } from 'lucide-react';

export function ResultSkeleton({ slow }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-6" role="status">
      <span className="sr-only">Checking the message…</span>
      <div aria-hidden="true" className="skeleton animate-pulse space-y-4">
        <div className="h-16 rounded-xl bg-paper-deep" />
        <div className="h-24 rounded-xl bg-paper" />
        <div className="h-4 w-3/4 rounded bg-paper-deep" />
        <div className="h-4 w-1/2 rounded bg-paper-deep" />
      </div>
      {slow && (
        <p className="mt-5 text-[0.95rem] leading-relaxed text-ink-soft">
          The server is waking up after a quiet spell. On the free plan this can take up to a minute. Your check will finish on its own.
        </p>
      )}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  const rateLimited = error?.code === 'rate_limited';
  return (
    <div role="alert" className="fade-up rounded-2xl border border-scam/25 bg-scam-bg p-4 sm:p-5">
      <div className="flex gap-3">
        <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-scam" />
        <div className="flex-1">
          <p className="font-semibold text-scam">{rateLimited ? 'Please slow down a little' : 'We couldn’t check this message'}</p>
          <p className="mt-1 leading-relaxed text-ink">{error?.message || 'Something went wrong. Please try again.'}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink/20 bg-white px-4 font-medium text-ink hover:border-ink/40"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
