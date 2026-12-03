import { setActiveAccount } from "@/lib/actions";
import { formatPkrFromPaisa } from "@/lib/format";
import { selectedAccount } from "@/lib/viewer";
import type { SessionViewer } from "@/lib/session";

export function AccountSwitcher({ user, tone = "dark" }: { user: SessionViewer; tone?: "dark" | "light" }) {
  const active = selectedAccount(user);
  return (
    <div className="switcher" data-tone={tone}>
      {user.accounts.map((account) => (
        <form action={setActiveAccount} key={account.id}>
          <input type="hidden" name="accountId" value={account.id} />
          <button className={account.id === active?.id ? "on" : ""} type="submit" data-testid={`account-${account.kind.toLowerCase()}`}>
            <span>{account.name}</span>
            <strong>{formatPkrFromPaisa(account.balancePaisa)}</strong>
          </button>
        </form>
      ))}
    </div>
  );
}
