import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../pw-src/lib/db/src/schema/index.ts";
// SUPABASE_DB_URL is provided to every Supabase Edge Function.
export const client = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: Number(Deno.env.get("PG_MAX") || 3) });
export const db = drizzle(client, { schema });
export * from "../pw-src/lib/db/src/schema/index.ts";
