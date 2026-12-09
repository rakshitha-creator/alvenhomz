"use client";

/** Shown instead of a blank screen if an admin page hits an error, with the message so it can be reported. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl bg-red-50 p-6 text-sm text-red-800">
      <h2 className="text-base font-semibold">Something went wrong on this page</h2>
      <p className="mt-2">Your last saved changes are safe. Please send this message to your developer:</p>
      <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-white p-3 text-xs text-red-900">{error.message || "Unknown error"}</pre>
      <button type="button" onClick={reset} className="btn-primary mt-4 py-2 text-xs">
        Try again
      </button>
    </div>
  );
}
