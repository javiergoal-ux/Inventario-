import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Para que el alojamiento compruebe que la aplicación y la base de datos responden. */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("La base de datos no responde:", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
