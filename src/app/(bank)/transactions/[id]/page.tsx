import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/current";
import { getTransaction } from "@/lib/banking";
import { formatAccountNumber, formatPkrFromPaisa, formatWhen } from "@/lib/format";

export const metadata = { title: "Receipt" };

export default async function TransactionDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { transaction, adminView } = await getTransaction(user, id);
  if (!transaction) notFound();
  const fictional = transaction.failureReason.toLowerCase().includes("fictional");
  return (
    <article className={`card receipt ${fictional ? "fictional" : ""}`} data-testid="receipt">
      <p className="kicker">Demo receipt</p>
      <div className="receipt-row">
        <h1 className="serif" style={{ fontSize: 42, marginBottom: 0 }}>{formatPkrFromPaisa(transaction.amountPaisa)}</h1>
        <span className={`status ${transaction.status}`}>{transaction.status === "SUCCESS" ? "Recorded" : "Not completed"}</span>
      </div>
      <p className="muted">{transaction.publicId} · {formatWhen(transaction.createdAt)} · Asia/Karachi</p>
      {adminView ? <p className="flash">Admin audit view of another demo profile. This is still simulated data.</p> : null}
      {fictional ? <div className="form-error" data-testid="fictional-receipt">{transaction.failureReason}</div> : null}
      <div className="list">
        <div className="tx-row"><span>Type</span><strong>{transaction.type}</strong></div>
        <div className="tx-row"><span>Counterparty</span><strong>{transaction.counterpartyName}</strong></div>
        <div className="tx-row"><span>Mobile</span><strong>{transaction.counterpartyPhone}</strong></div>
        <div className="tx-row"><span>Account</span><strong>{transaction.account.name} · {formatAccountNumber(transaction.account.number)}</strong></div>
        <div className="tx-row"><span>Balance after</span><strong>{transaction.balanceAfterPaisa !== null ? formatPkrFromPaisa(transaction.balanceAfterPaisa) : "—"}</strong></div>
        <div className="tx-row"><span>Note</span><strong>{transaction.note || "—"}</strong></div>
        {transaction.failureReason && !fictional ? <div className="tx-row"><span>Reason</span><strong>{transaction.failureReason}</strong></div> : null}
      </div>
      <p className="legal">This receipt documents a simulated demo entry. It is not a bank advice and cannot be cashed.</p>
      <Link className="btn quiet" href="/transactions">Back to activity</Link>
    </article>
  );
}
