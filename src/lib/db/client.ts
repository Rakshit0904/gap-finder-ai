import postgres from "postgres";
import { requireEnv } from "@/lib/env";

const globalForDb = globalThis as unknown as {
  sql?: postgres.Sql;
};

/**
 * Returns a pooled Postgres client safe for Vercel serverless & Next.js dev hot-reloading.
 * `prepare: false` is required when connecting through Supabase's connection pooler.
 */
export function getDb(): postgres.Sql {
  if (!globalForDb.sql) {
    globalForDb.sql = postgres(requireEnv("DATABASE_URL"), {
      prepare: false,
      ssl: "require",
      max: 5,
    });
  }
  return globalForDb.sql;
}