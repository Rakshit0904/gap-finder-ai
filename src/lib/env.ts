import { z } from "zod";

const serverEnvSchema = z.object({
  GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY is missing").optional(),
  GOOGLE_GENERATIVE_AI_API_KEY: z
    .string()
    .min(1, "GOOGLE_GENERATIVE_AI_API_KEY is missing")
    .optional(),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is missing").optional(),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 chars").optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getEnv(): ServerEnv {
  return serverEnvSchema.parse({
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  });
}

export function requireEnv(key: keyof ServerEnv): string {
  const env = getEnv();
  const value = env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}