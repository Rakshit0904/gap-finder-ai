import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { getGroqSmartModel } from "@/lib/ai/groq";

const topicExtractionSchema = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().min(2),
        subtopics: z.array(z.string().min(2)).min(1),
      })
    )
    .min(1)
    .max(12),
});

const createTopicSchema = z.object({
  title: z.string().min(2),
  subtopics: z.array(z.string().min(1)).default([]),
});

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();
  const topics = await sql`
    SELECT
      id,
      title,
      subtopics,
      exam_frequency AS "examFrequency",
      created_at::text AS "createdAt"
    FROM topics
    WHERE student_id = ${student.id}
    ORDER BY created_at ASC
  `;

  return NextResponse.json({ topics });
}

export async function POST(req: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    // Manual topic creation from UI
    if (body && typeof body.title === "string") {
      const parsed = createTopicSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid topic title." }, { status: 400 });
      }
      const sql = getDb();
      const inserted = await sql`
        INSERT INTO topics (student_id, title, subtopics)
        VALUES (${student.id}, ${parsed.data.title.trim()}, ${JSON.stringify(parsed.data.subtopics)}::jsonb)
        RETURNING id, title, subtopics, exam_frequency AS "examFrequency", created_at::text AS "createdAt"
      `;
      return NextResponse.json({ topic: inserted[0] }, { status: 201 });
    }

    // Generate Topic Map from uploaded Syllabus (or fallback to Notes)
    const sql = getDb();
    const force = Boolean(body?.force);

    if (!force) {
      const cached = await sql`
        SELECT id, title, subtopics, exam_frequency AS "examFrequency", created_at::text AS "createdAt"
        FROM topics
        WHERE student_id = ${student.id}
        ORDER BY created_at ASC
      `;
      if (cached.length > 0) {
        return NextResponse.json({ topics: cached, cached: true });
      }
    }

    let sourceDocs = await sql<{ title: string; rawText: string }[]>`
      SELECT title, raw_text AS "rawText"
      FROM documents
      WHERE student_id = ${student.id} AND doc_type = 'syllabus'
      ORDER BY created_at DESC
    `;

    if (sourceDocs.length === 0) {
      sourceDocs = await sql<{ title: string; rawText: string }[]>`
        SELECT title, raw_text AS "rawText"
        FROM documents
        WHERE student_id = ${student.id} AND doc_type = 'notes'
        ORDER BY created_at DESC
        LIMIT 2
      `;
    }

    if (sourceDocs.length === 0) {
      return NextResponse.json(
        { error: "Please upload a syllabus or lecture notes first (or load Sample OS Data)." },
        { status: 400 }
      );
    }

    const combinedText = sourceDocs
      .map((d) => `=== ${d.title} ===\n${d.rawText}`)
      .join("\n\n")
      .slice(0, 12000);

    const { output } = await generateText({
      model: getGroqSmartModel(),
      instructions:
        "You extract a clean, hierarchical syllabus topic map ONLY from the provided student text. Do not invent topics that are not present in the text.",
      prompt: `Break the following syllabus/notes into 3 to 10 clear main topics, each with 2 to 6 concise subtopics:\n\n${combinedText}`,
      output: Output.object({ schema: topicExtractionSchema }),
    });

    // Replace old topics when regenerating
    await sql`DELETE FROM topics WHERE student_id = ${student.id}`;

    const saved = [];
    for (const item of output.topics) {
      const rows = await sql`
        INSERT INTO topics (student_id, title, subtopics)
        VALUES (${student.id}, ${item.title}, ${JSON.stringify(item.subtopics)}::jsonb)
        RETURNING id, title, subtopics, exam_frequency AS "examFrequency", created_at::text AS "createdAt"
      `;
      saved.push(rows[0]);
    }

    return NextResponse.json({ topics: saved, cached: false }, { status: 201 });
  } catch (err) {
    console.error("Topic map error:", err);
    return NextResponse.json(
      { error: "Failed to generate topic map. Please try again." },
      { status: 500 }
    );
  }
}