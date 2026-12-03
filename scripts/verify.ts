import { DEMO_USERS, FICTIONAL_MERCHANT } from "../src/lib/constants";
import { prisma } from "../src/lib/prisma";
import { bindContext } from "../src/lib/context";
import { authenticate, createSession, getUserBySessionToken, revokeSessionToken } from "../src/lib/session";
import { adminOverview, performReceive, performTransfer, withUser } from "../src/lib/banking";
import { seedDemo } from "../prisma/seed";

const failures: string[] = [];

function check(name: string, condition: boolean, detail = "") {
  if (!condition) {
    failures.push(detail ? `${name}: ${detail}` : name);
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
    return;
  }
  console.log(`PASS ${name}`);
}

async function accountOf(email: string, kind: "CURRENT" | "WALLET" = "CURRENT") {
  return prisma.$transaction(async (tx) => {
    await bindContext(tx, { bypass: true });
    const user = await tx.user.findUnique({ where: { email }, include: { accounts: true } });
    if (!user) throw new Error(`Missing demo user ${email}`);
    const account = user.accounts.find((item) => item.kind === kind);
    if (!account) throw new Error(`Missing ${kind} account for ${email}`);
    return { user, account };
  });
}

async function run() {
  const role = await prisma.$transaction(async (tx) => {
    await bindContext(tx, {});
    return tx.$queryRaw<Array<{ current: string; rolsuper: boolean }>>`
      SELECT current_user AS current, rolsuper FROM pg_roles WHERE rolname = current_user
    `;
  });
  check("database role is not superuser", role[0]?.rolsuper === false, role[0]?.current ?? "unknown");

  const jareerLogin = await authenticate(DEMO_USERS.jareer.email, DEMO_USERS.jareer.password, {
    ip: "test",
    userAgent: "verify",
  });
  const faisalLogin = await authenticate(DEMO_USERS.faisal.email, DEMO_USERS.faisal.password, {
    ip: "test",
    userAgent: "verify",
  });
  const wrong = await authenticate(DEMO_USERS.jareer.email, "wrong-password", { ip: "test", userAgent: "verify" });
  const unknown = await authenticate("nobody@demo.jareer.bank", "wrong-password", { ip: "test", userAgent: "verify" });
  check("Jareer Ahmed can log in", jareerLogin.ok);
  check("Faisal Ali can log in", faisalLogin.ok);
  check("incorrect password is rejected", !wrong.ok);
  check("unknown account is rejected", !unknown.ok);

  const jareer = await accountOf(DEMO_USERS.jareer.email);
  const faisal = await accountOf(DEMO_USERS.faisal.email);
  check("Jareer starts with PKR 10,000", jareer.account.balancePaisa === 1_000_000n);
  check("Faisal starts with PKR 200,000,000", faisal.account.balancePaisa === 20_000_000_000n);
  check("profiles are separate users", jareer.user.id !== faisal.user.id);

  const visible = await prisma.$transaction(async (tx) => {
    await bindContext(tx, { userId: jareer.user.id });
    return tx.account.findMany();
  });
  check(
    "Jareer cannot read Faisal balances",
    visible.length === 2 && visible.every((account) => account.userId === jareer.user.id),
  );

  const faisalSelf = await prisma.$transaction(async (tx) => {
    await bindContext(tx, { userId: faisal.user.id });
    return tx.user.findMany();
  });
  check("Faisal without admin scope sees only himself", faisalSelf.length === 1 && faisalSelf[0]?.id === faisal.user.id);

  const overview = await adminOverview({ id: faisal.user.id, role: "ADMIN" });
  check("admin can see both demo profiles", overview.users.length === 2);
  let adminBlocked = false;
  try {
    await adminOverview({ id: jareer.user.id, role: "CUSTOMER" });
  } catch {
    adminBlocked = true;
  }
  check("customer cannot open admin data", adminBlocked);

  let directBlocked = false;
  try {
    await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
      await tx.account.update({ where: { id: jareer.account.id }, data: { balancePaisa: 1n } });
    });
  } catch {
    directBlocked = true;
  }
  check("direct balance update is blocked", directBlocked);

  await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
    await tx.contact.create({
      data: { userId: jareer.user.id, name: "Sana Test", phone: "03033330003", label: "QA" },
    });
  });
  const created = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.contact.findFirst({ where: { userId: jareer.user.id, phone: "03033330003" } }),
  );
  check("add contact works", Boolean(created));
  const searched = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.contact.findMany({
      where: { userId: jareer.user.id, name: { contains: "sana", mode: "insensitive" } },
    }),
  );
  check("contact search works", searched.length === 1);
  await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
    await tx.contact.updateMany({
      where: { id: created?.id ?? "", userId: jareer.user.id },
      data: { name: "Sana Updated", label: "Work" },
    });
  });
  const edited = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.contact.findFirst({ where: { userId: jareer.user.id, phone: "03033330003" } }),
  );
  check("edit contact works", edited?.name === "Sana Updated" && edited.label === "Work");
  const hidden = await withUser({ id: faisal.user.id, role: "ADMIN" }, async (tx) =>
    tx.contact.findMany({ where: { phone: "03033330003" } }),
  );
  check("saved contacts stay on their own profile", hidden.length === 0);
  await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
    await tx.contact.deleteMany({ where: { userId: jareer.user.id, phone: "03033330003" } });
  });
  const deleted = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.contact.findFirst({ where: { userId: jareer.user.id, phone: "03033330003" } }),
  );
  check("delete contact works", deleted === null);

  const lookup = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
    const rows = await tx.$queryRaw<Array<{ result: { name?: string; source?: string } | null }>>`
      SELECT lookup_recipient(${DEMO_USERS.faisal.phone}) AS result
    `;
    return rows[0]?.result;
  });
  check("saved number resolves to Faisal Ali", lookup?.name === "Faisal Ali" && lookup.source === "saved");

  const sent = await performTransfer({
    userId: jareer.user.id,
    accountId: jareer.account.id,
    amountPaisa: 50_000n,
    phone: DEMO_USERS.faisal.phone,
    note: "Verify transfer",
    type: "SEND",
  });
  const jareerAfter = await accountOf(DEMO_USERS.jareer.email);
  const faisalAfter = await accountOf(DEMO_USERS.faisal.email);
  check("demo transfer succeeds", sent.ok && sent.code === "OK");
  check("sender balance updates", jareerAfter.account.balancePaisa === 950_000n);
  check("receiver balance updates", faisalAfter.account.balancePaisa === 20_000_050_000n);

  const beforeFail = jareerAfter.account.balancePaisa;
  const insufficient = await performTransfer({
    userId: jareer.user.id,
    accountId: jareer.account.id,
    amountPaisa: 50_000_000_00n,
    phone: "03055550005",
    note: "Too large",
    type: "SEND",
  });
  const afterInsufficient = await accountOf(DEMO_USERS.jareer.email);
  check("insufficient balance is rejected", !insufficient.ok && insufficient.code === "INSUFFICIENT_FUNDS");
  check("failed transfer does not deduct funds", afterInsufficient.account.balancePaisa === beforeFail);

  const beforeFiction = afterInsufficient.account.balancePaisa;
  const fiction = await performTransfer({
    userId: jareer.user.id,
    accountId: jareer.account.id,
    amountPaisa: 10_000n,
    phone: FICTIONAL_MERCHANT.phone,
    note: "Game market",
    type: "SEND",
  });
  const afterFiction = await accountOf(DEMO_USERS.jareer.email);
  check("fictional payment error is returned", !fiction.ok && fiction.code === "FICTIONAL_DECLINE");
  check("fictional decline does not deduct funds", afterFiction.account.balancePaisa === beforeFiction);

  const transactions = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.transaction.findMany({ where: { userId: jareer.user.id } }),
  );
  const ids = transactions.map((item) => item.publicId);
  check("transaction history is saved", transactions.length >= 3);
  check("transaction ids are unique", new Set(ids).size === ids.length && ids.every((id) => id.startsWith("JR-")));

  const notes = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.notification.findMany({ where: { userId: jareer.user.id, title: "Fictional payment declined" } }),
  );
  check("Roblox-inspired fictional error is in Jareer's alerts", notes.length >= 1 && notes.some((item) => item.readAt === null));
  await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) => {
    await tx.notification.updateMany({
      where: { userId: jareer.user.id, readAt: null },
      data: { readAt: new Date() },
    });
  });
  const unread = await withUser({ id: jareer.user.id, role: "CUSTOMER" }, async (tx) =>
    tx.notification.count({ where: { userId: jareer.user.id, readAt: null } }),
  );
  check("notification read state is saved", unread === 0);

  const received = await performReceive({
    userId: jareer.user.id,
    accountId: jareer.account.id,
    amountPaisa: 2_500n,
    name: "External Demo",
    phone: "03099990009",
    note: "Simulated incoming",
  });
  const afterReceive = await accountOf(DEMO_USERS.jareer.email);
  check("simulated incoming payment is recorded", received.ok);
  check("incoming payment updates the demo balance", afterReceive.account.balancePaisa === beforeFiction + 2_500n);

  const token = await createSession(jareer.user.id, { ip: "test", userAgent: "verify" });
  const viewer = await getUserBySessionToken(token);
  check("session opens the right profile", viewer?.email === DEMO_USERS.jareer.email);
  await revokeSessionToken(token, "test");
  const gone = await getUserBySessionToken(token);
  check("logout revokes the session", gone === null);
}

async function main() {
  await seedDemo(true);
  try {
    await run();
  } finally {
    await seedDemo(true);
    await prisma.$disconnect();
  }
  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed.`);
    process.exit(1);
  }
  console.log("\nAll ledger checks passed.");
}

main().catch(async (error) => {
  console.error(error);
  try {
    await seedDemo(true);
  } catch (seedError) {
    console.error(seedError);
  }
  await prisma.$disconnect();
  process.exit(1);
});
