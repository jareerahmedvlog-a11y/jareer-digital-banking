import { requireUser } from "@/lib/current";
import { listOwnAudit, listSessions } from "@/lib/banking";
import { revokeSession, updateLoginAlerts } from "@/lib/actions";
import { formatWhen } from "@/lib/format";
import { Flash, PageHeader } from "@/components/ui";
import { PasswordForm } from "@/components/password-form";

export const metadata = { title: "Security" };

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const [sessions, audits] = await Promise.all([listSessions(user), listOwnAudit(user)]);
  return (
    <>
      <PageHeader kicker="Demo security" title="Security settings" text="Passwords are hashed. Signing out revokes the database session. This page never asks for a card PIN or CVV." />
      <Flash notice={query.notice} error={query.error} />
      <div className="grid-2">
        <PasswordForm />
        <form action={updateLoginAlerts} className="card">
          <h3>Login alerts</h3>
          <p className="sub">Choose whether this demo profile should keep a preference for sign-in notices.</p>
          <label className="field">
            <span>Preference</span>
            <select name="loginAlerts" defaultValue={user.loginAlerts ? "yes" : "no"} data-testid="login-alerts">
              <option value="yes">Keep login alerts on</option>
              <option value="no">Turn login alerts off</option>
            </select>
          </label>
          <button className="btn primary" type="submit">Save preference</button>
          <p className="muted">Last demo sign-in: {formatWhen(user.lastLoginAt)}</p>
        </form>
      </div>
      <article className="card" style={{ marginTop: 16 }}>
        <h3>Active sessions</h3>
        <div className="list">
          {sessions.map((session) => (
            <div className="tx-row" key={session.id}>
              <span>
                <strong>{session.id === user.sessionId ? "This device" : "Other session"}</strong>
                <small className="muted"> {session.ip || "local"} · {formatWhen(session.createdAt)}</small>
              </span>
              <form action={revokeSession}>
                <input type="hidden" name="id" value={session.id} />
                <button className="btn quiet" type="submit">Sign out</button>
              </form>
            </div>
          ))}
        </div>
      </article>
      <article className="card" style={{ marginTop: 16 }}>
        <h3>Recent security record</h3>
        <div className="list">
          {audits.map((audit) => (
            <div className="tx-row" key={audit.id}>
              <span><strong>{audit.action}</strong><small className="muted"> {audit.detail}</small></span>
              <span className="muted">{formatWhen(audit.createdAt)}</span>
            </div>
          ))}
        </div>
      </article>
    </>
  );
}
