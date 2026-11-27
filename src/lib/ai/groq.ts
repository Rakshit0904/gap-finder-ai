import { groq } from "@ai-sdk/groq";
import { requireEnv } from "@/lib/env";

export function getGroqSmartModel() {
  requireEnv("GROQ_API_KEY");
  return groq("openai/gpt-oss-120b");
}

export function getGroqFastModel() {
  requireEnv("GROQ_API_KEY");
  return groq("openai/gpt-oss-20b");
}