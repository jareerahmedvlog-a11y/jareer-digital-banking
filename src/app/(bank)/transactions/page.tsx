import Link from "next/link";
import { requireUser } from "@/lib/current";
import { listTransactions } from "@/lib/banking";
import { formatPkrFromPaisa, formatWhen } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Activity" };

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; status?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const rows = await listTransactions(user, query);
  return (
    <>
      <PageHeader kicker="Demo ledger" title="Transaction history" text="Every simulated success and failure stays on this profile. Failed payments do not change the demo balance." />
      <form className="filters" action="/transactions">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name, number, or reference" data-testid="tx-search" />
        <select name="type" defaultValue={query.type ?? ""}>
          <option value="">All types</option>
          <option value="SEND">Send</option>
          <option value="WALLET">Wallet</option>
          <option value="RECEIVE">Receive</option>
        </select>
        <select name="status" defaultValue={query.status ?? ""}>
          <option value="">All results</option>
          <option value="SUCCESS">Successful</option>
          <option value="FAILED">Failed</option>
        </select>
        <button className="btn primary" type="submit">Filter</button>
      </form>
      <div className="card table-wrap">
        {rows.length === 0 ? <Empty title="No demo records" text="Transfers you make will be listed here with a unique reference." /> : (
          <table className="responsive">
            <thead>
              <tr><th>Reference</th><th>When</th><th>Party</th><th>Type</th><th>Result</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td data-label="Reference"><Link href={`/transactions/${row.publicId}`}>{row.publicId}</Link></td>
                  <td data-label="When">{formatWhen(row.createdAt)}</td>
                  <td data-label="Party">{row.counterpartyName}<br /><span className="muted">{row.counterpartyPhone}</span></td>
                  <td data-label="Type">{row.type}</td>
                  <td data-label="Result"><span className={`status ${row.status}`}>{row.status === "SUCCESS" ? "Recorded" : "Not completed"}</span></td>
                  <td data-label="Amount" className={row.type === "RECEIVE" ? "amount in" : "amount out"}>{formatPkrFromPaisa(row.amountPaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
