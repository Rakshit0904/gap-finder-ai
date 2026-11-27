import { getDb } from "@/lib/db/client";
import { generateQueryEmbedding, toVectorLiteral } from "@/lib/rag/embeddings";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  documentTitle: string;
  docType: "syllabus" | "notes" | "past_paper";
  content: string;
  chapter: string;
  section: string;
  pageNumber: number;
  similarity: number;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  lowConfidence: boolean;
  topSimilarity: number;
}

/**
 * Retrieves the most relevant chunks for a student using pgvector cosine similarity.
 * Enforces strict retrieval confidence: if top similarity < minSimilarity, flags lowConfidence = true.
 */
export async function retrieveRelevantChunks(
  studentId: string,
  query: string,
  options?: {
    topK?: number;
    docType?: "syllabus" | "notes" | "past_paper";
    minSimilarity?: number;
  }
): Promise<RetrievalResult> {
  const topK = options?.topK ?? 5;
  const minSimilarity = options?.minSimilarity ?? 0.42;
  const sql = getDb();

  const queryVec = await generateQueryEmbedding(query);
  const vecLiteral = toVectorLiteral(queryVec);

  const rows = options?.docType
    ? await sql<RetrievedChunk[]>`
        SELECT
          c.id,
          c.document_id AS "documentId",
          d.title AS "documentTitle",
          d.doc_type AS "docType",
          c.content,
          c.chapter,
          c.section,
          c.page_number AS "pageNumber",
          (1 - (c.embedding <=> ${vecLiteral}::vector))::float AS similarity
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.student_id = ${studentId}
          AND d.doc_type = ${options.docType}
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <=> ${vecLiteral}::vector ASC
        LIMIT ${topK}
      `
    : await sql<RetrievedChunk[]>`
        SELECT
          c.id,
          c.document_id AS "documentId",
          d.title AS "documentTitle",
          d.doc_type AS "docType",
          c.content,
          c.chapter,
          c.section,
          c.page_number AS "pageNumber",
          (1 - (c.embedding <=> ${vecLiteral}::vector))::float AS similarity
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.student_id = ${studentId}
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <=> ${vecLiteral}::vector ASC
        LIMIT ${topK}
      `;

  const topSimilarity = rows[0]?.similarity ?? 0;
  const filtered = rows.filter((r) => r.similarity >= minSimilarity);

  return {
    chunks: filtered,
    lowConfidence: filtered.length === 0,
    topSimilarity,
  };
}