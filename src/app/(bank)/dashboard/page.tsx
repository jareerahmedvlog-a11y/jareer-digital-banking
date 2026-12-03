import Link from "next/link";
import { requireUser } from "@/lib/current";
import { dashboardData } from "@/lib/banking";
import { formatPkrFromPaisa, formatWhen, maskPhone } from "@/lib/format";
import { selectedAccount } from "@/lib/viewer";
import { AccountSwitcher } from "@/components/account-switcher";
import { Empty } from "@/components/ui";

export const metadata = { title: "Overview" };

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await dashboardData(user);
  const account = selectedAccount(user);
  return (
    <>
      <section className="hero">
        <div className="hero-top">
          <span className="pill">Demo balance</span>
          <span className="pill">{account?.number}</span>
        </div>
        <p className="muted">{account?.name} · simulated funds</p>
        <div className="balance" data-testid="demo-balance">{account ? formatPkrFromPaisa(account.balancePaisa) : "PKR 0"}</div>
        <p className="muted">Held only inside this demo. Refreshing or signing out does not erase it.</p>
        <AccountSwitcher user={user} />
      </section>
      <section className="quick">
        <Link href="/send"><strong>Send money</strong><br /><small>Simulated transfer</small></Link>
        <Link href="/wallet"><strong>Mobile wallet</strong><br /><small>EasyPaisa-inspired demo</small></Link>
        <Link href="/receive"><strong>Receive</strong><br /><small>Record incoming demo funds</small></Link>
        <Link href="/contacts"><strong>Contacts</strong><br /><small>Saved recipients</small></Link>
      </section>
      <section className="grid-2">
        <article className="card">
          <div className="card-head"><h3>Recent demo activity</h3><Link href="/transactions">See all</Link></div>
          {data.transactions.length === 0 ? <Empty title="No demo activity yet" text="A transfer, wallet payment, or incoming receipt will appear here." /> : (
            <div className="list">
              {data.transactions.map((item) => (
                <Link key={item.id} href={`/transactions/${item.publicId}`}>
                  <span>
                    <strong>{item.counterpartyName}</strong>
                    <small className="muted"> {formatWhen(item.createdAt)} · {item.publicId}</small>
                  </span>
                  <span className={item.status === "FAILED" ? "amount out" : item.type === "RECEIVE" ? "amount in" : "amount out"}>
                    {item.type === "RECEIVE" ? "+" : "−"}{formatPkrFromPaisa(item.amountPaisa)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </article>
        <div>
          <article className="card">
            <div className="card-head"><h3>Alerts</h3><Link href="/notifications">Open</Link></div>
            {data.notifications.length === 0 ? <Empty title="No alerts" text="Demo notices will stay here after you refresh." /> : (
              <div className="list">
                {data.notifications.map((item) => (
                  <div key={item.id}>
                    <strong>{item.title}</strong>
                    <p className="muted">{item.body}</p>
                  </div>
                ))}
              </div>
            )}
          </article>
          <article className="card" style={{ marginTop: 16 }}>
            <h3>Saved contacts</h3>
            {data.contacts.length === 0 ? <Empty title="No contacts yet" text="Add a recipient before sending." /> : (
              <div className="list">
                {data.contacts.map((contact) => (
                  <div key={contact.id}><strong>{contact.name}</strong><span>{maskPhone(contact.phone)}</span></div>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>
      <p className="legal">Jareer Digital Banking is a simulated demo. Balances, contacts, and transfers are fictional and have no cash value.</p>
    </>
  );
}
