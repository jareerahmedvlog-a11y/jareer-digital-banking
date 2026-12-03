import { requireUser } from "@/lib/current";
import { initials } from "@/lib/format";
import { AppFrame } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function BankLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppFrame fullName={user.fullName} role={user.role} initials={initials(user.fullName)} unread={user.unreadCount}>
      <div className="page-rise">{children}</div>
    </AppFrame>
  );
}
