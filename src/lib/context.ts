import type { Prisma } from "@prisma/client";

export type Tx = Prisma.TransactionClient;

let restrictToAppRole: boolean | null = null;

export type AppContext = {
  userId?: string;
  sessionHash?: string;
  loginEmail?: string;
  admin?: boolean;
  audit?: boolean;
  notify?: boolean;
  bypass?: boolean;
  password?: boolean;
};

export async function bindContext(tx: Tx, ctx: AppContext) {
  if (restrictToAppRole === null) {
    const rows = await tx.$queryRaw<Array<{ rolsuper: boolean }>>`
      SELECT rolsuper FROM pg_roles WHERE rolname = current_user
    `;
    restrictToAppRole = rows[0]?.rolsuper === true;
  }
  if (restrictToAppRole) {
    await tx.$executeRawUnsafe("SET LOCAL ROLE jareer_app");
  }
  await tx.$queryRaw`
    SELECT
      set_config('app.user_id', ${ctx.userId ?? ""}, true),
      set_config('app.session_hash', ${ctx.sessionHash ?? ""}, true),
      set_config('app.login_email', ${ctx.loginEmail ?? ""}, true),
      set_config('app.admin_scope', ${ctx.admin ? "on" : ""}, true),
      set_config('app.audit', ${ctx.audit ? "on" : ""}, true),
      set_config('app.notify', ${ctx.notify ? "on" : ""}, true),
      set_config('app.bypass', ${ctx.bypass ? "on" : ""}, true),
      set_config('app.allow_password_change', ${ctx.password ? "on" : ""}, true),
      set_config('app.ledger', '', true)
  `;
}
