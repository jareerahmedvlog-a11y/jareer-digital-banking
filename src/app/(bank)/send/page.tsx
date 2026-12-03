import { requireUser } from "@/lib/current";
import { listContacts } from "@/lib/banking";
import { formatPkrFromPaisa } from "@/lib/format";
import { sendMoneyAction } from "@/lib/actions";
import { PageHeader } from "@/components/ui";
import { TransferForm } from "@/components/transfer-form";
import { selectedAccount } from "@/lib/viewer";

export const metadata = { title: "Send money" };

export default async function SendPage() {
  const user = await requireUser();
  const contacts = await listContacts(user, "");
  const active = selectedAccount(user);
  return (
    <>
      <PageHeader kicker="Demo transfer" title="Send money" text="Move simulated funds to a mobile number. If the number belongs to the other demo profile, that ledger is credited too." />
      <TransferForm
        action={sendMoneyAction}
        mode="send"
        activeAccountId={active?.id ?? ""}
        accounts={user.accounts.map((account) => ({
          id: account.id,
          name: account.name,
          number: account.number,
          balanceLabel: formatPkrFromPaisa(account.balancePaisa),
        }))}
        contacts={contacts.map((contact) => ({ name: contact.name, phone: contact.phone }))}
      />
    </>
  );
}
