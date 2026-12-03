import { redirect } from "next/navigation";
import { requireUser } from "@/lib/current";
import { adminOverview } from "@/lib/banking";
import { formatPkrFromPaisa, formatWhen } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  const data = await adminOverview(user);
  return (
    <>
      <PageHeader kicker="Demo administration" title="Admin dashboard" text="Operational view of the simulator. Customer profiles still cannot read each other's private ledgers." />
      <section className="quick">
        <div><strong>{data.users.length}</strong><br /><small>Demo profiles</small></div>
        <div><strong>{data.txCount}</strong><br /><small>Ledger entries</small></div>
        <div><strong>{data.failedCount}</strong><br /><small>Failed entries</small></div>
        <div><strong>{formatPkrFromPaisa(data.volumePaisa)}</strong><br /><small>Simulated sent volume</small></div>
      </section>
      <article className="card table-wrap" style={{ marginTop: 16 }}>
        <h3>Profiles</h3>
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Mobile</th><th>Current</th><th>Wallet</th><th>Last login</th></tr></thead>
          <tbody>
            {data.users.map((person) => {
              const current = person.accounts.find((account) => account.kind === "CURRENT");
              const wallet = person.accounts.find((account) => account.kind === "WALLET");
              return (
                <tr key={person.id}>
                  <td data-label="Name">{person.fullName}<br /><span className="muted">{person.email}</span></td>
                  <td data-label="Role">{person.role}</td>
                  <td data-label="Mobile">{person.phone}</td>
                  <td data-label="Current">{current ? formatPkrFromPaisa(current.balancePaisa) : "—"}</td>
                  <td data-label="Wallet">{wallet ? formatPkrFromPaisa(wallet.balancePaisa) : "—"}</td>
                  <td data-label="Last login">{formatWhen(person.lastLoginAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </article>
      <div className="grid-2">
        <article className="card">
          <h3>Recent ledger</h3>
          <div className="list">
            {data.transactions.map((item) => (
              <div key={item.id}>
                <strong>{item.user.fullName}</strong> {item.type} {formatPkrFromPaisa(item.amountPaisa)}
                <div className="muted">{item.publicId} · {item.status} · {formatWhen(item.createdAt)}</div>
              </div>
            ))}
          </div>
        </article>
        <article className="card">
          <h3>Audit log</h3>
          <div className="list">
            {data.audits.map((item) => (
              <div key={item.id}>
                <strong>{item.action}</strong>
                <div className="muted">{item.user?.fullName ?? "Unknown"} · {item.detail} · {formatWhen(item.createdAt)}</div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </>
  );
}
