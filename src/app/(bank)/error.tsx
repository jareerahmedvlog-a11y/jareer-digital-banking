"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  return (
    <div className="card">
      <p className="kicker">Demo</p>
      <h1>Something in the demo needs another try</h1>
      <p>The simulator hit an unexpected error. Your demo ledger was not marked successful.</p>
      <button className="btn primary" type="button" onClick={() => reset()}>Try again</button>
    </div>
  );
}
