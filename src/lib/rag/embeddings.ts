import { embed, embedMany } from "ai";
import { google } from "@ai-sdk/google";
import { requireEnv } from "@/lib/env";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIM = 768;

/**
 * Generates 768-dim embeddings in batches of 20 using Google AI Studio free tier.
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  requireEnv("GOOGLE_GENERATIVE_AI_API_KEY");
  const model = google.textEmbeddingModel(EMBEDDING_MODEL);
  const allEmbeddings: number[][] = [];

  const batchSize = 20;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const { embeddings } = await embedMany({
      model,
      values: batch,
      providerOptions: {
        google: {
          outputDimensionality: EMBEDDING_DIM,
        },
      },
    });
    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}

export async function generateQueryEmbedding(query: string): Promise<number[]> {
  requireEnv("GOOGLE_GENERATIVE_AI_API_KEY");
  const { embedding } = await embed({
    model: google.textEmbeddingModel(EMBEDDING_MODEL),
    value: query,
    providerOptions: {
      google: {
        outputDimensionality: EMBEDDING_DIM,
      },
    },
  });
  return embedding;
}

export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}