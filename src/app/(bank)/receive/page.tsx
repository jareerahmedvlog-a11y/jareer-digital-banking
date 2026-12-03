import { requireUser } from "@/lib/current";
import { formatPkrFromPaisa } from "@/lib/format";
import { receiveMoneyAction } from "@/lib/actions";
import { PageHeader } from "@/components/ui";
import { TransferForm } from "@/components/transfer-form";
import { selectedAccount } from "@/lib/viewer";

export const metadata = { title: "Receive" };

export default async function ReceivePage() {
  const user = await requireUser();
  const active = selectedAccount(user);
  return (
    <>
      <PageHeader
        kicker="Demo receipt"
        title="Receive money"
        text="Record a simulated incoming payment from outside the two demo profiles. Each receipt is capped at PKR 1,000,000 and is not a real deposit."
      />
      <TransferForm
        action={receiveMoneyAction}
        mode="receive"
        activeAccountId={active?.id ?? ""}
        accounts={user.accounts.map((account) => ({
          id: account.id,
          name: account.name,
          number: account.number,
          balanceLabel: formatPkrFromPaisa(account.balancePaisa),
        }))}
        contacts={[]}
      />
    </>
  );
}
