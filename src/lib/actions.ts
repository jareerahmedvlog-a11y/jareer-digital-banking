"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { COOKIE_NAME } from "./constants";
import { requireUser, requestMeta } from "./current";
import { authenticate, createSession, revokeSessionToken } from "./session";
import { lookupRecipient, performReceive, performTransfer, withUser } from "./banking";
import { hashPassword, verifyPassword } from "./password";
import { formatPkrFromPaisa } from "./format";
import { cleanText, normalizePhone, parseAmountToPaisa, receiveLimitPaisa } from "./validators";
import { FICTIONAL_MERCHANT } from "./constants";

export type ActionState = {
  error?: string;
  ok?: boolean;
  message?: string;
  publicId?: string;
  balanceLabel?: string;
};

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

function flash(path: string, key: "notice" | "error", message: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const meta = await requestMeta();
  const result = await authenticate(String(formData.get("email") || ""), String(formData.get("password") || ""), meta);
  if (!result.ok) return { error: result.message };
  const token = await createSession(result.userId, meta);
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, cookieOptions());
  redirect("/dashboard");
}

export async function logoutAction() {
  const jar = await cookies();
  const meta = await requestMeta();
  await revokeSessionToken(jar.get(COOKIE_NAME)?.value, meta.ip);
  jar.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
  redirect("/login");
}

export async function setActiveAccount(formData: FormData) {
  const user = await requireUser();
  const accountId = String(formData.get("accountId") || "");
  const account = user.accounts.find((item) => item.id === accountId);
  if (!account) flash("/dashboard", "error", "That demo account is not on this profile.");
  await withUser(user, async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { activeAccountId: accountId } });
    await tx.auditLog.create({
      data: { userId: user.id, action: "ACCOUNT_SELECTED", detail: account.name, ip: (await requestMeta()).ip },
    });
  }, { audit: true });
  revalidatePath("/", "layout");
}

export async function lookupAction(phone: string) {
  const user = await requireUser();
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  return lookupRecipient(user, normalized);
}

async function moneyAction(formData: FormData, type: "SEND" | "WALLET" | "RECEIVE"): Promise<ActionState> {
  const user = await requireUser();
  const accountId = String(formData.get("accountId") || "");
  const account = user.accounts.find((item) => item.id === accountId);
  if (!account) return { error: "Choose a valid demo account." };
  const phone = normalizePhone(String(formData.get("phone") || ""));
  if (!phone) return { error: "Enter a mobile number in the format 03XXXXXXXXX." };
  const note = cleanText(String(formData.get("note") || ""), 120);

  if (type === "RECEIVE") {
    const amount = parseAmountToPaisa(String(formData.get("amount") || ""), receiveLimitPaisa());
    const name = cleanText(String(formData.get("senderName") || ""), 80);
    if (!amount) return { error: "Enter a simulated incoming amount up to PKR 1,000,000." };
    if (name.length < 2) return { error: "Enter the sender name." };
    const result = await performReceive({
      userId: user.id,
      accountId,
      amountPaisa: amount,
      name,
      phone,
      note,
    });
    revalidatePath("/", "layout");
    if (!result.ok) return { error: result.message, publicId: result.publicId };
    return {
      ok: true,
      message: result.message,
      publicId: result.publicId,
      balanceLabel: result.balancePaisa !== undefined ? formatPkrFromPaisa(result.balancePaisa) : undefined,
    };
  }

  const amount = parseAmountToPaisa(String(formData.get("amount") || ""));
  if (!amount) return { error: "Enter a demo amount greater than zero." };
  if (phone === user.phone) return { error: "You cannot send a demo transfer to your own number." };
  const result = await performTransfer({
    userId: user.id,
    accountId,
    amountPaisa: amount,
    phone,
    note,
    type,
  });
  revalidatePath("/", "layout");
  if (!result.ok) return { error: result.message, publicId: result.publicId };
  return {
    ok: true,
    message: result.message,
    publicId: result.publicId,
    balanceLabel: result.balancePaisa !== undefined ? formatPkrFromPaisa(result.balancePaisa) : undefined,
  };
}

export async function sendMoneyAction(_prev: ActionState, formData: FormData) {
  return moneyAction(formData, "SEND");
}

export async function walletMoneyAction(_prev: ActionState, formData: FormData) {
  return moneyAction(formData, "WALLET");
}

export async function receiveMoneyAction(_prev: ActionState, formData: FormData) {
  return moneyAction(formData, "RECEIVE");
}

export async function saveContact(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  const name = cleanText(String(formData.get("name") || ""), 80);
  const label = cleanText(String(formData.get("label") || "Personal"), 40) || "Personal";
  const phone = normalizePhone(String(formData.get("phone") || ""));
  if (name.length < 2) flash("/contacts", "error", "Enter the contact name.");
  if (!phone) flash("/contacts", "error", "Enter a mobile number in the format 03XXXXXXXXX.");
  if (phone === user.phone) flash("/contacts", "error", "You cannot save your own number as a contact.");
  if (phone === FICTIONAL_MERCHANT.phone && name !== FICTIONAL_MERCHANT.name) {
    flash("/contacts", "error", "That reserved demo number belongs to the fictional game market.");
  }
  const meta = await requestMeta();
  try {
    await withUser(user, async (tx) => {
      if (id) {
        const updated = await tx.contact.updateMany({
          where: { id, userId: user.id },
          data: { name, phone, label },
        });
        if (updated.count !== 1) throw new Error("MISSING");
      } else {
        await tx.contact.create({ data: { userId: user.id, name, phone, label } });
      }
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: id ? "CONTACT_UPDATED" : "CONTACT_CREATED",
          detail: `${name} ${phone}`,
          ip: meta.ip,
        },
      });
    }, { audit: true });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code === "P2002") flash("/contacts", "error", "That number is already in your saved contacts.");
    if (error instanceof Error && error.message === "MISSING") {
      flash("/contacts", "error", "That contact is no longer on this profile.");
    }
    console.error(error);
    flash("/contacts", "error", "The contact could not be saved.");
  }
  revalidatePath("/contacts");
  flash("/contacts", "notice", id ? "Contact updated." : "Contact saved.");
}

export async function deleteContact(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  const meta = await requestMeta();
  await withUser(user, async (tx) => {
    const existing = await tx.contact.findFirst({ where: { id, userId: user.id } });
    if (!existing) return;
    await tx.contact.delete({ where: { id: existing.id } });
    await tx.auditLog.create({
      data: { userId: user.id, action: "CONTACT_DELETED", detail: `${existing.name} ${existing.phone}`, ip: meta.ip },
    });
  }, { audit: true });
  revalidatePath("/contacts");
  flash("/contacts", "notice", "Contact deleted.");
}

export async function markNotification(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  const all = formData.get("all") === "1";
  await withUser(user, async (tx) => {
    if (all) {
      await tx.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
      return;
    }
    await tx.notification.updateMany({
      where: { id, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  });
  revalidatePath("/", "layout");
}

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const fullName = cleanText(String(formData.get("fullName") || ""), 80);
  const city = cleanText(String(formData.get("city") || ""), 60);
  const phone = normalizePhone(String(formData.get("phone") || ""));
  if (fullName.length < 2) return { error: "Enter your name." };
  if (city.length < 2) return { error: "Enter your city." };
  if (!phone) return { error: "Enter a mobile number in the format 03XXXXXXXXX." };
  if (phone === FICTIONAL_MERCHANT.phone) return { error: "That number is reserved for the fictional demo merchant." };
  const meta = await requestMeta();
  try {
    await withUser(user, async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { fullName, city, phone } });
      await tx.auditLog.create({
        data: { userId: user.id, action: "PROFILE_UPDATED", detail: fullName, ip: meta.ip },
      });
      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Profile updated",
          body: "Your demo profile details were saved.",
          kind: "INFO",
          href: "/profile",
        },
      });
    }, { audit: true, notify: true });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code === "P2002") return { error: "That mobile number is already used by another demo profile." };
    console.error(error);
    return { error: "The profile could not be saved." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Demo profile saved." };
}

export async function updateLoginAlerts(formData: FormData) {
  const user = await requireUser();
  const enabled = String(formData.get("loginAlerts") || "") === "yes";
  const meta = await requestMeta();
  await withUser(user, async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { loginAlerts: enabled } });
    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "SECURITY_PREFERENCE",
        detail: enabled ? "Login alerts on" : "Login alerts off",
        ip: meta.ip,
      },
    });
  }, { audit: true });
  revalidatePath("/security");
  flash("/security", "notice", "Security preference saved.");
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = String(formData.get("current") || "");
  const next = String(formData.get("next") || "");
  const confirm = String(formData.get("confirm") || "");
  if (next.length < 8 || next.length > 200) return { error: "Use at least 8 characters for the new password." };
  if (next !== confirm) return { error: "The new passwords do not match." };
  const stored = await withUser(user, async (tx) => tx.user.findUnique({ where: { id: user.id } }));
  if (!stored || !(await verifyPassword(current, stored.passwordHash))) {
    return { error: "The current password does not match." };
  }
  const passwordHash = await hashPassword(next);
  const meta = await requestMeta();
  await withUser(user, async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: user.sessionId } },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { userId: user.id, action: "PASSWORD_CHANGED", detail: "Demo password changed", ip: meta.ip },
    });
    await tx.notification.create({
      data: {
        userId: user.id,
        title: "Password changed",
        body: "Your demo password was updated and other sessions were signed out.",
        kind: "WARNING",
        href: "/security",
      },
    });
  }, { audit: true, notify: true, password: true });
  revalidatePath("/security");
  return { ok: true, message: "Password updated. Other demo sessions were signed out." };
}

export async function revokeSession(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") || "");
  const meta = await requestMeta();
  await withUser(user, async (tx) => {
    await tx.session.updateMany({
      where: { id, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { userId: user.id, action: "SESSION_REVOKED", detail: id, ip: meta.ip },
    });
  }, { audit: true });
  if (id === user.sessionId) {
    const jar = await cookies();
    jar.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
    redirect("/login");
  }
  revalidatePath("/security");
  flash("/security", "notice", "Session signed out.");
}
