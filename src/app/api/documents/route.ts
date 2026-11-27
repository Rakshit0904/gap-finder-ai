import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { extractPagesFromFile } from "@/lib/rag/extract";
import { chunkPages } from "@/lib/rag/chunker";
import { generateEmbeddings, toVectorLiteral } from "@/lib/rag/embeddings";

const docTypeSchema = z.enum(["syllabus", "notes", "past_paper"]);

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();
  const docs = await sql`
    SELECT id, title, doc_type AS "docType", chunk_count AS "chunkCount", created_at AS "createdAt"
    FROM documents
    WHERE student_id = ${student.id}
    ORDER BY created_at DESC
  `;

  return NextResponse.json({ documents: docs });
}

export async function POST(req: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const docTypeRaw = formData.get("docType");
    const parsedType = docTypeSchema.safeParse(docTypeRaw);
    if (!parsedType.success) {
      return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
    }

    const file = formData.get("file") as File | null;
    const pastedText = (formData.get("pastedText") as string | null)?.trim() ?? "";
    const customTitle = (formData.get("title") as string | null)?.trim() ?? "";

    let title = customTitle;
    let pages;

    if (file && file.size > 0) {
      if (file.size > 4 * 1024 * 1024) {
        return NextResponse.json(
          { error: "File exceeds 4 MB limit for serverless processing." },
          { status: 400 }
        );
      }
      title = title || file.name;
      const buffer = await file.arrayBuffer();
      pages = await extractPagesFromFile(file.name, buffer);
    } else if (pastedText.length >= 20) {
      title = title || `Pasted ${parsedType.data} (${new Date().toLocaleDateString()})`;
      const buffer = new TextEncoder().encode(pastedText).buffer;
      pages = await extractPagesFromFile("pasted.txt", buffer);
    } else {
      return NextResponse.json(
        { error: "Please upload a PDF/TXT/MD file or paste at least 20 characters of text." },
        { status: 400 }
      );
    }

    const chunks = chunkPages(pages);
    if (chunks.length === 0) {
      return NextResponse.json({ error: "No text chunks could be created." }, { status: 400 });
    }

    const embeddings = await generateEmbeddings(chunks.map((c) => c.content));
    const rawText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join("\n\n");

    const sql = getDb();
    const insertedDocs = await sql<{ id: string }[]>`
      INSERT INTO documents (student_id, title, doc_type, raw_text, chunk_count)
      VALUES (${student.id}, ${title}, ${parsedType.data}, ${rawText}, ${chunks.length})
      RETURNING id
    `;
    const documentId = insertedDocs[0].id;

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

    return NextResponse.json(
      {
        document: {
          id: documentId,
          title,
          docType: parsedType.data,
          chunkCount: chunks.length,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Document upload error:", err);
    const message = err instanceof Error ? err.message : "Failed to process document.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}