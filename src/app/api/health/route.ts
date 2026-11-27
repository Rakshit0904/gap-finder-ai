import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export async function GET() {
  const env = getEnv();

  return NextResponse.json({
    ok: true,
    service: "gapfinder-ai",
    timestamp: new Date().toISOString(),
    configured: {
      groq: Boolean(env.GROQ_API_KEY),
      embeddings: Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY),
      database: Boolean(env.DATABASE_URL),
      authSecret: Boolean(env.AUTH_SECRET),
    },
  });
}