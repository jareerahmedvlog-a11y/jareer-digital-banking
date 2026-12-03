import { randomBytes } from "crypto";
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { PrismaClient } from "@prisma/client";

function readEnv() {
  const path = resolve(process.cwd(), ".env");
  const text = readFileSync(path, "utf8");
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(trimmed.slice(0, idx).trim(), value);
  }
  return { path, values };
}

async function main() {
  const { path, values } = readEnv();
  const direct = values.get("DIRECT_URL");
  if (!direct) throw new Error("DIRECT_URL is missing from .env");
  process.env.DATABASE_URL = direct;
  process.env.DIRECT_URL = direct;
  const admin = new PrismaClient();
  try {
    const role = await admin.$queryRaw<Array<{ rolsuper: boolean; rolbypassrls: boolean }>>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user
    `;
    const current = role[0];
    if (!current?.rolsuper && !current?.rolbypassrls) {
      console.log("Database role already enforces row level security.");
      return;
    }

    const password = randomBytes(24).toString("hex");
    await admin.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jareer_app') THEN
          CREATE ROLE jareer_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
        END IF;
      END
      $$;
    `);
    await admin.$executeRawUnsafe(`ALTER ROLE jareer_app WITH LOGIN PASSWORD '${password}'`);
    const databases = await admin.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
    const database = databases[0]?.name;
    if (!database) throw new Error("Could not read the current database name.");
    const safeDatabase = database.replaceAll('"', "");
    await admin.$executeRawUnsafe(`GRANT CONNECT ON DATABASE "${safeDatabase}" TO jareer_app`);
    await admin.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO jareer_app`);
    await admin.$executeRawUnsafe(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO jareer_app`,
    );
    await admin.$executeRawUnsafe(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO jareer_app`);
    await admin.$executeRawUnsafe(`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO jareer_app`);
    await admin.$executeRawUnsafe(`ALTER ROLE jareer_app SET search_path = public`);

    const url = new URL(direct);
    url.username = "jareer_app";
    url.password = password;
    url.searchParams.set("pgbouncer", "true");
    url.searchParams.set("connection_limit", "8");
    const appUrl = url.toString();
    values.set("DATABASE_URL", appUrl);
    values.set("DIRECT_URL", appUrl);
    values.set("AUTH_SECRET", randomBytes(32).toString("hex"));
    const body = [...values.entries()].map(([key, value]) => `${key}="${value}"`).join("\n") + "\n";
    writeFileSync(path, body);
    console.log("Application database role is ready.");
  } finally {
    await admin.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
