import { requireUser } from "@/lib/current";
import { listContacts } from "@/lib/banking";
import { formatPkrFromPaisa } from "@/lib/format";
import { walletMoneyAction } from "@/lib/actions";
import { PageHeader } from "@/components/ui";
import { TransferForm } from "@/components/transfer-form";
import { selectedAccount } from "@/lib/viewer";

export const metadata = { title: "Mobile wallet" };

export default async function WalletPage() {
  const user = await requireUser();
  const contacts = await listContacts(user, "");
  const active = selectedAccount(user);
  return (
    <>
      <PageHeader
        kicker="EasyPaisa-inspired demo"
        title="Mobile wallet transfer"
        text="This flow borrows the familiar pattern of sending to a mobile number. No EasyPaisa account is connected, and the transfer is simulated."
      />
      <TransferForm
        action={walletMoneyAction}
        mode="wallet"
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
