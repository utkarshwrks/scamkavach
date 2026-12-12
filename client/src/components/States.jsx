export function ResultSkeleton({ slow }) {
  return (
    <div className="rounded-md border border-line bg-white p-4 sm:p-5" role="status">
      <span className="sr-only">Checking the message…</span>
      <div aria-hidden="true" className="skeleton animate-pulse space-y-4">
        <div className="h-11 w-48 rounded-sm bg-paper-deep" />
        <div className="h-3 rounded-sm bg-paper-deep" />
        <div className="h-24 rounded-sm bg-paper" />
        <div className="h-3 w-3/4 rounded-sm bg-paper-deep" />
        <div className="h-3 w-1/2 rounded-sm bg-paper-deep" />
      </div>
      {slow && (
        <p className="mt-5 border-l-[3px] border-rule pl-3 text-[0.95rem] leading-relaxed text-ink-soft">
          The server is waking up after a quiet spell. On the free plan this can take up to a minute. Your check will finish on its own.
        </p>
      )}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  const rateLimited = error?.code === 'rate_limited';
  return (
    <div role="alert" className="fade-up rounded-md border border-line border-l-4 border-l-scam bg-white p-4 sm:p-5">
      <p className="font-display text-lg font-semibold text-scam">{rateLimited ? 'Please slow down a little' : 'We couldn’t check this message'}</p>
      <p className="mt-1 leading-relaxed">{error?.message || 'Something went wrong. Please try again.'}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 min-h-11 rounded-sm border border-ink px-4 font-medium text-ink hover:bg-paper"
      >
        Try again
      </button>
    </div>
  );
}
