import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { SAMPLE_DOCUMENTS } from "@/lib/sample-data";
import { extractPagesFromFile } from "@/lib/rag/extract";
import { chunkPages } from "@/lib/rag/chunker";
import { generateEmbeddings, toVectorLiteral } from "@/lib/rag/embeddings";

export async function POST() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sql = getDb();
    const existing = await sql<{ title: string }[]>`
      SELECT title FROM documents WHERE student_id = ${student.id}
    `;
    const existingTitles = new Set(existing.map((d) => d.title));

    let createdCount = 0;

    for (const sample of SAMPLE_DOCUMENTS) {
      if (existingTitles.has(sample.title)) continue;

      const buffer = new TextEncoder().encode(sample.text).buffer;
      const pages = await extractPagesFromFile(sample.title, buffer);
      const chunks = chunkPages(pages);
      const embeddings = await generateEmbeddings(chunks.map((c) => c.content));
      const rawText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join("\n\n");

      const inserted = await sql<{ id: string }[]>`
        INSERT INTO documents (student_id, title, doc_type, raw_text, chunk_count)
        VALUES (${student.id}, ${sample.title}, ${sample.docType}, ${rawText}, ${chunks.length})
        RETURNING id
      `;
      const documentId = inserted[0].id;

      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const vecLiteral = toVectorLiteral(embeddings[i]);
        await sql`
          INSERT INTO chunks (document_id, student_id, chunk_index, content, chapter, section, page_number, embedding)
          VALUES (
            ${documentId},
            ${student.id},
            ${c.chunkIndex},
            ${c.content},
            ${c.chapter},
            ${c.section},
            ${c.pageNumber},
            ${vecLiteral}::vector
          )
        `;
      }
      createdCount++;
    }

    return NextResponse.json({ ok: true, createdCount });
  } catch (err) {
    console.error("Sample data load error:", err);
    const message = err instanceof Error ? err.message : "Failed to load sample data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}