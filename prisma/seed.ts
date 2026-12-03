import { DEMO_USERS, FICTIONAL_MERCHANT } from "../src/lib/constants";
import { prisma } from "../src/lib/prisma";
import { bindContext } from "../src/lib/context";
import { hashPassword } from "../src/lib/password";
import { performTransfer } from "../src/lib/banking";

async function wipe() {
  await prisma.$transaction(async (tx) => {
    await bindContext(tx, { bypass: true });
    await tx.auditLog.deleteMany();
    await tx.notification.deleteMany();
    await tx.transaction.deleteMany();
    await tx.session.deleteMany();
    await tx.contact.deleteMany();
    await tx.user.updateMany({ data: { activeAccountId: null } });
    await tx.account.deleteMany();
    await tx.user.deleteMany();
  });
}

export async function seedDemo(reset = false) {
  if (reset) await wipe();
  const existing = await prisma.$transaction(async (tx) => {
    await bindContext(tx, { bypass: true });
    return tx.user.count();
  });
  if (existing > 0) return { skipped: true as const };

  const [jareerHash, faisalHash] = await Promise.all([
    hashPassword(DEMO_USERS.jareer.password),
    hashPassword(DEMO_USERS.faisal.password),
  ]);

  const created = await prisma.$transaction(async (tx) => {
    await bindContext(tx, { bypass: true });
    const jareer = await tx.user.create({
      data: {
        email: DEMO_USERS.jareer.email,
        fullName: DEMO_USERS.jareer.fullName,
        passwordHash: jareerHash,
        role: "CUSTOMER",
        phone: DEMO_USERS.jareer.phone,
        city: DEMO_USERS.jareer.city,
        accounts: {
          create: [
            {
              kind: "CURRENT",
              name: "Current account",
              number: DEMO_USERS.jareer.currentNumber,
              balancePaisa: BigInt(DEMO_USERS.jareer.openingPkr) * 100n,
            },
            {
              kind: "WALLET",
              name: "Mobile wallet",
              number: DEMO_USERS.jareer.walletNumber,
              balancePaisa: 0n,
            },
          ],
        },
      },
      include: { accounts: true },
    });
    const faisal = await tx.user.create({
      data: {
        email: DEMO_USERS.faisal.email,
        fullName: DEMO_USERS.faisal.fullName,
        passwordHash: faisalHash,
        role: "ADMIN",
        phone: DEMO_USERS.faisal.phone,
        city: DEMO_USERS.faisal.city,
        accounts: {
          create: [
            {
              kind: "CURRENT",
              name: "Current account",
              number: DEMO_USERS.faisal.currentNumber,
              balancePaisa: BigInt(DEMO_USERS.faisal.openingPkr) * 100n,
            },
            {
              kind: "WALLET",
              name: "Mobile wallet",
              number: DEMO_USERS.faisal.walletNumber,
              balancePaisa: 0n,
            },
          ],
        },
      },
      include: { accounts: true },
    });

    const jareerCurrent = jareer.accounts.find((account) => account.kind === "CURRENT");
    const faisalCurrent = faisal.accounts.find((account) => account.kind === "CURRENT");
    if (!jareerCurrent || !faisalCurrent) throw new Error("Opening accounts were not created.");

    await tx.user.update({ where: { id: jareer.id }, data: { activeAccountId: jareerCurrent.id } });
    await tx.user.update({ where: { id: faisal.id }, data: { activeAccountId: faisalCurrent.id } });

    await tx.contact.createMany({
      data: [
        {
          userId: jareer.id,
          name: DEMO_USERS.faisal.fullName,
          phone: DEMO_USERS.faisal.phone,
          label: "Family",
        },
        {
          userId: jareer.id,
          name: FICTIONAL_MERCHANT.name,
          phone: FICTIONAL_MERCHANT.phone,
          label: FICTIONAL_MERCHANT.label,
        },
        {
          userId: faisal.id,
          name: DEMO_USERS.jareer.fullName,
          phone: DEMO_USERS.jareer.phone,
          label: "Friend",
        },
      ],
    });

    await tx.notification.createMany({
      data: [
        {
          userId: jareer.id,
          title: "Demo profile ready",
          body: "Jareer Ahmed is signed into a simulated ledger opening at PKR 10,000. Nothing here is a real bank balance.",
          kind: "INFO",
          href: "/dashboard",
          readAt: new Date(),
        },
        {
          userId: faisal.id,
          title: "Demo profile ready",
          body: "Faisal Ali is signed into a simulated ledger opening at PKR 200,000,000. Admin tools are available on this demo profile.",
          kind: "INFO",
          href: "/dashboard",
        },
      ],
    });

    return { jareerId: jareer.id, accountId: jareerCurrent.id };
  });

  const fictional = await performTransfer({
    userId: created.jareerId,
    accountId: created.accountId,
    amountPaisa: 49900n,
    phone: FICTIONAL_MERCHANT.phone,
    note: "Fictional game marketplace",
    type: "SEND",
  });
  if (fictional.ok || fictional.code !== "FICTIONAL_DECLINE") {
    throw new Error(`Expected the fictional decline while seeding, received ${fictional.code}`);
  }
  return { skipped: false as const };
}

async function main() {
  const result = await seedDemo(process.argv.includes("--reset"));
  console.log(result.skipped ? "Demo data already present." : "Demo data seeded.");
}

if (process.argv[1]?.includes("seed")) {
  main()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
