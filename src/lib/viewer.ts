import type { SessionViewer } from "./session";

export function selectedAccount(user: SessionViewer) {
  return (
    user.accounts.find((account) => account.id === user.activeAccountId) ??
    user.accounts.find((account) => account.kind === "CURRENT") ??
    user.accounts[0]
  );
}
