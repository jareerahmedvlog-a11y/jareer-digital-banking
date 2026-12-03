import type { Role, TxStatus, TxType } from "@prisma/client";
import { prisma } from "./prisma";
import { bindContext, type Tx } from "./context";
import type { SessionViewer } from "./session";
import { FICTIONAL_DECLINE_MESSAGE } from "./constants";

export type Actor = { id: string; role: Role };

type TransferPayload = {
  ok: boolean;
  code: string;
  publicId?: string;
  balancePaisa?: string;
  message?: string;
};

export type MoneyResult = {
  ok: boolean;
  code: string;
  publicId?: string;
  balancePaisa?: bigint;
  message: string;
};

function mapPayload(payload: TransferPayload): MoneyResult {
  const message =
    payload.message ||
    (payload.code === "FICTIONAL_DECLINE"
      ? FICTIONAL_DECLINE_MESSAGE
      : payload.ok
        ? "Demo transfer completed."
        : "The demo transfer could not be completed.");
  return {
    ok: Boolean(payload.ok),
    code: payload.code,
    publicId: payload.publicId,
    balancePaisa: payload.balancePaisa !== undefined ? BigInt(payload.balancePaisa) : undefined,
    message,
  };
}

export async function withUser<T>(
  actor: Actor,
  fn: (tx: Tx) => Promise<T>,
  options?: { admin?: boolean; audit?: boolean; notify?: boolean; password?: boolean },
) {
  return prisma.$transaction(
    async (tx) => {
      await bindContext(tx, {
        userId: actor.id,
        admin: Boolean(options?.admin && actor.role === "ADMIN"),
        audit: options?.audit,
        notify: options?.notify,
        password: options?.password,
      });
      return fn(tx);
    },
    { timeout: 20000, maxWait: 15000 },
  );
}

async function callLedger(userId: string, sql: Promise<Array<{ result: TransferPayload | string }>>) {
  const rows = await sql;
  const raw = rows[0]?.result;
  const payload = (typeof raw === "string" ? JSON.parse(raw) : raw) as TransferPayload;
  if (!payload?.code) {
    throw new Error(`Ledger returned an unexpected result for ${userId}`);
  }
  return mapPayload(payload);
}

export async function performTransfer(input: {
  userId: string;
  accountId: string;
  amountPaisa: bigint;
  phone: string;
  note: string;
  type: "SEND" | "WALLET";
}) {
  return prisma.$transaction(async (tx) => {
    await bindContext(tx, { userId: input.userId });
    return callLedger(
      input.userId,
      tx.$queryRaw<Array<{ result: TransferPayload | string }>>`
        SELECT demo_transfer(
          ${input.accountId}::uuid,
          ${input.amountPaisa}::bigint,
          ${input.phone},
          ${input.note},
          ${input.type}
        ) AS result
      `,
    );
  });
}

export async function performReceive(input: {
  userId: string;
  accountId: string;
  amountPaisa: bigint;
  name: string;
  phone: string;
  note: string;
}) {
  return prisma.$transaction(async (tx) => {
    await bindContext(tx, { userId: input.userId });
    return callLedger(
      input.userId,
      tx.$queryRaw<Array<{ result: TransferPayload | string }>>`
        SELECT demo_receive(
          ${input.accountId}::uuid,
          ${input.amountPaisa}::bigint,
          ${input.name},
          ${input.phone},
          ${input.note}
        ) AS result
      `,
    );
  });
}

export async function lookupRecipient(actor: Actor, phone: string) {
  return withUser(actor, async (tx) => {
    const rows = await tx.$queryRaw<Array<{ result: { name?: string; source?: string } | string | null }>>`
      SELECT lookup_recipient(${phone}) AS result
    `;
    const raw = rows[0]?.result;
    if (!raw) return null;
    const parsed = (typeof raw === "string" ? JSON.parse(raw) : raw) as { name?: string; source?: string };
    if (!parsed.name) return null;
    return { name: parsed.name, source: parsed.source === "saved" ? "saved" as const : "directory" as const };
  });
}

export async function dashboardData(user: SessionViewer) {
  return withUser(user, async (tx) => {
    const [transactions, notifications, contacts] = await Promise.all([
      tx.transaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { account: true },
      }),
      tx.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      tx.contact.findMany({
        where: { userId: user.id },
        orderBy: { name: "asc" },
        take: 4,
      }),
    ]);
    return { transactions, notifications, contacts };
  });
}

export async function listTransactions(
  user: SessionViewer,
  filters: { q?: string; type?: string; status?: string },
) {
  const type = filters.type === "SEND" || filters.type === "RECEIVE" || filters.type === "WALLET" ? filters.type : undefined;
  const status = filters.status === "SUCCESS" || filters.status === "FAILED" ? filters.status : undefined;
  const q = filters.q?.trim() ?? "";
  return withUser(user, async (tx) =>
    tx.transaction.findMany({
      where: {
        userId: user.id,
        ...(type ? { type: type as TxType } : {}),
        ...(status ? { status: status as TxStatus } : {}),
        ...(q
          ? {
              OR: [
                { publicId: { contains: q, mode: "insensitive" } },
                { counterpartyName: { contains: q, mode: "insensitive" } },
                { counterpartyPhone: { contains: q } },
                { note: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 80,
      include: { account: true },
    }),
  );
}

export async function getTransaction(user: SessionViewer, publicId: string) {
  const own = await withUser(user, async (tx) =>
    tx.transaction.findFirst({
      where: { publicId, userId: user.id },
      include: { account: true },
    }),
  );
  if (own || user.role !== "ADMIN") return { transaction: own, adminView: false };
  const audited = await withUser(
    user,
    async (tx) =>
      tx.transaction.findFirst({
        where: { publicId },
        include: { account: true, user: { select: { fullName: true, email: true } } },
      }),
    { admin: true },
  );
  return { transaction: audited, adminView: Boolean(audited) };
}

export async function listContacts(user: SessionViewer, q: string) {
  const query = q.trim();
  return withUser(user, async (tx) =>
    tx.contact.findMany({
      where: {
        userId: user.id,
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { phone: { contains: query } },
                { label: { contains: query, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
    }),
  );
}

export async function listNotifications(user: SessionViewer) {
  return withUser(user, async (tx) =>
    tx.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
  );
}

export async function listSessions(user: SessionViewer) {
  return withUser(user, async (tx) =>
    tx.session.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
  );
}

export async function listOwnAudit(user: SessionViewer) {
  return withUser(user, async (tx) =>
    tx.auditLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  );
}

export async function adminOverview(actor: Actor) {
  if (actor.role !== "ADMIN") {
    throw new Error("Admin permission is required.");
  }
  return withUser(
    actor,
    async (tx) => {
      const [users, transactions, audits, txCount, failedCount, volume] = await Promise.all([
        tx.user.findMany({
          orderBy: { fullName: "asc" },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            city: true,
            lastLoginAt: true,
            accounts: { select: { kind: true, name: true, balancePaisa: true } },
          },
        }),
        tx.transaction.findMany({
          orderBy: { createdAt: "desc" },
          take: 12,
          include: { user: { select: { fullName: true } }, account: true },
        }),
        tx.auditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { user: { select: { fullName: true } } },
        }),
        tx.transaction.count(),
        tx.transaction.count({ where: { status: "FAILED" } }),
        tx.transaction.aggregate({
          where: { status: "SUCCESS", type: { in: ["SEND", "WALLET"] } },
          _sum: { amountPaisa: true },
        }),
      ]);
      return {
        users,
        transactions,
        audits,
        txCount,
        failedCount,
        volumePaisa: volume._sum.amountPaisa ?? 0n,
      };
    },
    { admin: true },
  );
}
