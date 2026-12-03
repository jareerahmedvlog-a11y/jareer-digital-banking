import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "./constants";
import { getUserBySessionToken, type SessionViewer } from "./session";

export const requireUser = cache(async (): Promise<SessionViewer> => {
  const jar = await cookies();
  const user = await getUserBySessionToken(jar.get(COOKIE_NAME)?.value);
  if (!user) redirect("/login");
  return user;
});

export async function requestMeta() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || h.get("x-real-ip") || "local",
    userAgent: h.get("user-agent") || "",
  };
}
