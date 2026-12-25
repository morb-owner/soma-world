import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/drizzle/schema";

const connectionString = process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL;

export const isDatabaseConfigured = Boolean(connectionString);
export const sqlClient = connectionString
  ? postgres(connectionString, {
      max: 1,
      prepare: false,
      ssl: "require",
      connect_timeout: 8,
      idle_timeout: 20,
      max_lifetime: 60 * 5,
    })
  : null;

export const db = sqlClient ? drizzle(sqlClient, { schema }) : null;
export type SomaDatabase = NonNullable<typeof db>;

export function requireDatabase(): SomaDatabase {
  if (!db) throw new Error("DATABASE_NOT_CONFIGURED");
  return db;
}
