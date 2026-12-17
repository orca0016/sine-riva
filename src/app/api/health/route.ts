import { sql } from "drizzle-orm";

export const dynamic = "force-static";

export async function GET() {
  if (process.env.CAPACITOR_BUILD === "true") return Response.json({ ok: true, storage: "native-offline" });
  try {
    const { db } = await import("@/db");
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, storage: "server-healthcheck" });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}