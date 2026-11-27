import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { getGroqSmartModel } from "@/lib/ai/groq";
import { retrieveRelevantChunks, type RetrievedChunk } from "@/lib/rag/retrieve";
import type { QuizQuestion } from "@/lib/quiz/types";

const generatedQuizSchema = z.object({
  questions: z
    .array(
      z.object({
        chunkIndex: z.number().int().min(0),
        type: z.enum(["mcq", "short"]),
        question: z.string().min(10),
        options: z.array(z.string()),
        correctAnswer: z.string().min(1),
      })
    )
    .min(3)
    .max(8),
});

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();
  const [quizzes, attempts] = await Promise.all([
    sql`
      SELECT id, title, questions, created_at::text AS "createdAt"
      FROM quizzes
      WHERE student_id = ${student.id}
      ORDER BY created_at DESC
    `,
    sql`
      SELECT
        id,
        quiz_id AS "quizId",
        overall_score AS "overallScore",
        topic_scores AS "topicScores",
        answers,
        created_at::text AS "createdAt"
      FROM quiz_attempts
      WHERE student_id = ${student.id}
      ORDER BY created_at DESC
    `,
  ]);

  return NextResponse.json({ quizzes, attempts });
}

export async function POST(req: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const focusTopicIds = Array.isArray(body?.topicIds) ? (body.topicIds as string[]) : null;
    const title =
      typeof body?.title === "string" && body.title.trim()
        ? body.title.trim()
        : `Diagnostic Quiz (${new Date().toLocaleDateString()})`;

    const sql = getDb();
    const topicRows = await sql<{ id: string; title: string; subtopics: string[] }[]>`
      SELECT id, title, subtopics
      FROM topics
      WHERE student_id = ${student.id}
      ORDER BY exam_frequency DESC, created_at ASC
    `;
    let topics = Array.from(topicRows);

    if (topics.length === 0) {
      return NextResponse.json(
        { error: "Generate your Topic Map first before creating a diagnostic quiz." },
        { status: 400 }
      );
    }

    if (focusTopicIds && focusTopicIds.length > 0) {
      const filtered = topics.filter((t) => focusTopicIds.includes(t.id));
      if (filtered.length > 0) topics = filtered;
    }

    const contextPool: { topicId: string; topicTitle: string; chunk: RetrievedChunk }[] = [];
    const seenChunkIds = new Set<string>();

    for (const topic of topics.slice(0, 6)) {
      const query = `${topic.title} ${Array.isArray(topic.subtopics) ? topic.subtopics.join(" ") : ""}`;
      let res = await retrieveRelevantChunks(student.id, query, {
        topK: 2,
        docType: "notes",
        minSimilarity: 0.28,
      });

      if (res.chunks.length === 0) {
        res = await retrieveRelevantChunks(student.id, query, {
          topK: 2,
          minSimilarity: 0.28,
        });
      }

      for (const chunk of res.chunks) {
        if (!seenChunkIds.has(chunk.id)) {
          seenChunkIds.add(chunk.id);
          contextPool.push({ topicId: topic.id, topicTitle: topic.title, chunk });
        }
      }
    }

    if (contextPool.length === 0) {
      return NextResponse.json(
        {
          error:
            "Retrieval confidence is too low—no relevant notes were found for your topics. Please upload lecture notes first.",
        },
        { status: 400 }
      );
    }

    const numberedContext = contextPool
      .map(
        (item, idx) =>
          `[CHUNK_${idx}] (Topic: ${item.topicTitle})\n${item.chunk.content}`
      )
      .join("\n\n---\n\n");

    const targetCount = Math.min(6, Math.max(4, contextPool.length));

    const { output } = await generateText({
      model: getGroqSmartModel(),
      instructions:
        "You are a strict exam diagnostic generator. Create questions ONLY from the provided numbered chunks. NEVER use outside knowledge. For every question, set chunkIndex to the exact [CHUNK_N] index it came from. Mix 'mcq' (provide exactly 4 distinct options in the options array, and correctAnswer must match one option verbatim) and 'short' (options should be [] and correctAnswer should be a concise 1-2 sentence reference answer from the chunk).",
      prompt: `Generate ${targetCount} diagnostic questions covering the different topics below.\n\n${numberedContext}`,
      output: Output.object({ schema: generatedQuizSchema }),
    });

    const questions: QuizQuestion[] = output.questions.map((q, idx) => {
      const safeIndex = Math.min(Math.max(0, q.chunkIndex), contextPool.length - 1);
      const source = contextPool[safeIndex];
      const isMcq = q.type === "mcq" && q.options.length >= 2;

      return {
        id: `q_${idx + 1}`,
        topicId: source.topicId,
        topicTitle: source.topicTitle,
        type: isMcq ? "mcq" : "short",
        question: q.question,
        options: isMcq ? q.options.slice(0, 4) : undefined,
        correctAnswer: q.correctAnswer,
        citation: {
          chunkId: source.chunk.id,
          documentTitle: source.chunk.documentTitle,
          chapter: source.chunk.chapter,
          section: source.chunk.section,
          pageNumber: source.chunk.pageNumber,
          snippet: source.chunk.content,
        },
      };
    });

    const inserted = await sql`
      INSERT INTO quizzes (student_id, title, questions)
      VALUES (${student.id}, ${title}, ${JSON.stringify(questions)}::jsonb)
      RETURNING id, title, questions, created_at::text AS "createdAt"
    `;

    return NextResponse.json({ quiz: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Quiz generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate quiz. Please try again." },
      { status: 500 }
    );
  }
}