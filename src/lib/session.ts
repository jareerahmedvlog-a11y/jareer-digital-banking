import { createHash, randomBytes } from "crypto";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";
import { bindContext, type Tx } from "./context";
import { hashPassword, verifyPassword } from "./password";
import { isEmail, normalizeEmail } from "./validators";
import { SESSION_DAYS } from "./constants";

export type SessionViewer = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  phone: string;
  city: string;
  loginAlerts: boolean;
  activeAccountId: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  sessionId: string;
  accounts: Array<{
    id: string;
    kind: "CURRENT" | "WALLET";
    name: string;
    number: string;
    balancePaisa: bigint;
  }>;
  unreadCount: number;
};

const INVALID_MESSAGE = "Those credentials do not match the demo records.";
let dummyHash: Promise<string> | null = null;

function placeholderHash() {
  dummyHash ??= hashPassword("invalid-password-placeholder");
  return dummyHash;
}

function tokenHash(token: string) {
  const pepper = process.env.AUTH_SECRET;
  if (!pepper) throw new Error("AUTH_SECRET is not set.");
  return createHash("sha256").update(`${pepper}:${token}`).digest("hex");
}

async function countFailedLogins(email: string) {
  const since = new Date(Date.now() - 15 * 60 * 1000);
  return prisma.$transaction(async (tx) => {
    await bindContext(tx, { loginEmail: email });
    return tx.auditLog.count({
      where: { action: "LOGIN_FAILED", detail: email, createdAt: { gt: since } },
    });
  });
}

async function writeAudit(
  tx: Tx,
  userId: string | null,
  action: string,
  detail: string,
  ip: string,
) {
  await tx.auditLog.create({
    data: { userId, action, detail, ip },
  });
}

export async function authenticate(
  emailRaw: string,
  password: string,
  meta: { ip: string; userAgent: string },
) {
  const email = normalizeEmail(emailRaw);
  if (!isEmail(email) || password.length < 8 || password.length > 200) {
    return { ok: false as const, message: INVALID_MESSAGE };
  }

  const attempts = await countFailedLogins(email);
  if (attempts >= 8) {
    return { ok: false as const, message: "Too many attempts. Wait a few minutes and try the demo login again." };
  }

  const user = await prisma.$transaction(async (tx) => {
    await bindContext(tx, { loginEmail: email });
    return tx.user.findUnique({ where: { email } });
  });

  const passwordOk = user
    ? await verifyPassword(password, user.passwordHash)
    : await verifyPassword(password, await placeholderHash());
  if (!user || !passwordOk) {
    await prisma.$transaction(async (tx) => {
      await bindContext(tx, { loginEmail: email, audit: true });
      await writeAudit(tx, null, "LOGIN_FAILED", email, meta.ip);
    });
    return { ok: false as const, message: INVALID_MESSAGE };
  }

  return { ok: true as const, userId: user.id };
}

export async function createSession(userId: string, meta: { ip: string; userAgent: string }) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.$transaction(async (tx) => {
    await bindContext(tx, { userId, audit: true });
    await tx.session.create({
      data: {
        userId,
        tokenHash: tokenHash(token),
        userAgent: meta.userAgent.slice(0, 240),
        ip: meta.ip.slice(0, 80),
        expiresAt,
      },
    });
    await tx.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    await writeAudit(tx, userId, "LOGIN", "Demo session started", meta.ip);
  });
  return token;
}

export async function getUserBySessionToken(token: string | null | undefined): Promise<SessionViewer | null> {
  if (!token) return null;
  const hash = tokenHash(token);
  return prisma.$transaction(
    async (tx) => {
      await bindContext(tx, { sessionHash: hash });
    const session = await tx.session.findFirst({
      where: { tokenHash: hash, revokedAt: null, expiresAt: { gt: new Date() } },
      include: {
        user: {
          include: { accounts: { orderBy: { kind: "asc" } } },
        },
      },
    });
    if (!session) return null;
    await bindContext(tx, { userId: session.userId, sessionHash: hash });
    const unreadCount = await tx.notification.count({
      where: { userId: session.userId, readAt: null },
    });
    const { passwordHash, accounts, ...safe } = session.user;
    void passwordHash;
    return {
      id: safe.id,
      email: safe.email,
      fullName: safe.fullName,
      role: safe.role,
      phone: safe.phone,
      city: safe.city,
      loginAlerts: safe.loginAlerts,
      activeAccountId: safe.activeAccountId,
      lastLoginAt: safe.lastLoginAt,
      createdAt: safe.createdAt,
      sessionId: session.id,
      unreadCount,
      accounts: accounts.map((account) => ({
        id: account.id,
        kind: account.kind,
        name: account.name,
        number: account.number,
        balancePaisa: account.balancePaisa,
      })),
    };
    },
    { maxWait: 15000, timeout: 20000 },
  );
}

export async function revokeSessionToken(token: string | null | undefined, ip: string) {
  if (!token) return;
  const hash = tokenHash(token);
  await prisma.$transaction(async (tx) => {
    await bindContext(tx, { sessionHash: hash });
    const session = await tx.session.findFirst({
      where: { tokenHash: hash, revokedAt: null },
    });
    if (!session) return;
    await bindContext(tx, { userId: session.userId, sessionHash: hash, audit: true });
    await tx.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    await writeAudit(tx, session.userId, "LOGOUT", "Demo session ended", ip);
  });
}

export { tokenHash };
