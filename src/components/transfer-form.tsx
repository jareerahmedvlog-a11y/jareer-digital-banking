"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { lookupAction, type ActionState } from "@/lib/actions";
import { SubmitButton } from "./submit-button";

type AccountOption = { id: string; name: string; number: string; balanceLabel: string };
type ContactOption = { name: string; phone: string };

const initial: ActionState = {};

export function TransferForm({
  action,
  mode,
  accounts,
  activeAccountId,
  contacts,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  mode: "send" | "wallet" | "receive";
  accounts: AccountOption[];
  activeAccountId: string;
  contacts: ContactOption[];
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(action, initial);
  const [stage, setStage] = useState<"edit" | "review">("edit");
  const [accountId, setAccountId] = useState(activeAccountId || accounts[0]?.id || "");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [senderName, setSenderName] = useState("");
  const [note, setNote] = useState("");
  const [match, setMatch] = useState<{ name: string; source: string } | null>(null);

  useEffect(() => {
    if (state.ok || state.error) router.refresh();
  }, [state, router]);

  useEffect(() => {
    const handle = setTimeout(() => {
      const digits = phone.replace(/[^\d]/g, "");
      if (digits.length < 11) {
        setMatch(null);
        return;
      }
      lookupAction(phone).then((result) => setMatch(result)).catch(() => setMatch(null));
    }, 250);
    return () => clearTimeout(handle);
  }, [phone]);

  const account = accounts.find((item) => item.id === accountId) ?? accounts[0];
  const saved = contacts.find((contact) => contact.phone === phone.replace(/[^\d]/g, ""));

  return (
    <form action={formAction} className="card" onSubmit={() => setStage("edit")}>
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="amount" value={amount} />
      <input type="hidden" name="phone" value={phone} />
      <input type="hidden" name="note" value={note} />
      {mode === "receive" ? <input type="hidden" name="senderName" value={senderName} /> : null}
      {state.error ? <div className="form-error" role="alert" data-testid="form-error">{state.error} {state.publicId ? <Link href={`/transactions/${state.publicId}`}>View record</Link> : null}</div> : null}
      {state.ok ? (
        <div className="form-success" role="status" data-testid="form-success">
          <strong>{state.message}</strong>
          {state.balanceLabel ? <div>Updated demo balance {state.balanceLabel}</div> : null}
          {state.publicId ? <Link href={`/transactions/${state.publicId}`}>Open receipt {state.publicId}</Link> : null}
        </div>
      ) : null}

      {stage === "edit" ? (
        <>
          <label className="field">
            <span>Demo account</span>
            <select data-testid="account-select" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              {accounts.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.balanceLabel}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{mode === "receive" ? "Simulated amount (PKR)" : "Amount (PKR)"}</span>
            <input data-testid="amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
          </label>
          {mode === "receive" ? (
            <label className="field">
              <span>Sender name</span>
              <input data-testid="sender-name" value={senderName} onChange={(event) => setSenderName(event.target.value)} placeholder="External sender" />
            </label>
          ) : null}
          <label className="field">
            <span>{mode === "receive" ? "Sender mobile" : "Recipient mobile"}</span>
            <input data-testid="phone" inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="03XXXXXXXXX" />
          </label>
          {saved || match ? (
            <div className="suggest" data-testid="saved-match">
              <span>{match?.source === "directory" && !saved ? "Demo profile" : "Saved contact"}</span>
              <strong>{saved?.name || match?.name}</strong>
            </div>
          ) : phone.replace(/[^\d]/g, "").length >= 11 ? (
            <div className="suggest"><span>No saved contact for this number</span></div>
          ) : null}
          {mode !== "receive" && contacts.length ? (
            <div className="chips">
              {contacts.map((contact) => (
                <button key={contact.phone} type="button" onClick={() => setPhone(contact.phone)}>
                  {contact.name}
                </button>
              ))}
            </div>
          ) : null}
          <label className="field">
            <span>Note</span>
            <input data-testid="note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional demo note" />
          </label>
          <button className="btn primary" type="button" data-testid="review-transfer" onClick={() => setStage("review")}>
            Review demo {mode === "receive" ? "receipt" : "transfer"}
          </button>
        </>
      ) : (
        <>
          <div className="list">
            <div className="tx-row"><span>Account</span><strong>{account?.name}</strong></div>
            <div className="tx-row"><span>Amount</span><strong>PKR {amount || "0"}</strong></div>
            <div className="tx-row"><span>Mobile</span><strong>{phone || "—"}</strong></div>
            <div className="tx-row"><span>Name</span><strong>{mode === "receive" ? senderName || "—" : saved?.name || match?.name || "Unsaved recipient"}</strong></div>
            <div className="tx-row"><span>Fee</span><strong>PKR 0</strong></div>
          </div>
          <p className="sub">This stays inside the simulator. No real wallet, card, or bank payment is created.</p>
          <div className="row-actions">
            <button className="btn quiet" type="button" onClick={() => setStage("edit")}>Back</button>
            <SubmitButton pendingLabel="Recording demo ledger" testId="confirm-transfer">
              Confirm demo {mode === "receive" ? "receipt" : "transfer"}
            </SubmitButton>
          </div>
        </>
      )}
    </form>
  );
}
