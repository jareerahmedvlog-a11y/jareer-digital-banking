import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, database: true, demo: true });
  } catch (error) {
    console.error("Database health check failed", error);
    return Response.json({ ok: false, database: false, demo: true }, { status: 503 });
  }
}
