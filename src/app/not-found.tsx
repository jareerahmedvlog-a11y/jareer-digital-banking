import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth-panel">
      <div className="panel-card">
        <p className="kicker">Demo</p>
        <h2>That page is not in the simulator</h2>
        <p className="sub">The link does not match a Jareer demo screen.</p>
        <Link className="btn primary" href="/login">Back to demo login</Link>
      </div>
    </main>
  );
}
