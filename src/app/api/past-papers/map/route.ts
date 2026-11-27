import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { generateEmbeddings } from "@/lib/rag/embeddings";
import { cosineSimilarity } from "@/lib/rag/similarity";

function extractQuestionsFromText(rawText: string): string[] {
  const cleaned = rawText.replace(/\[Page \d+\]/g, "").trim();

  // Split by common question prefixes like "Q1.", "1.", "Question 1:"
  const byPrefix = cleaned
    .split(/\n(?=(?:Q\d+|Question\s+\d+|\d+[.)])\s)/i)
    .map((q) => q.replace(/\s+/g, " ").trim())
    .filter((q) => q.length >= 15);

  if (byPrefix.length >= 2) {
    return byPrefix.slice(0, 30);
  }

  // Fallback: split by question marks or newlines
  return cleaned
    .split(/\n+|(?<=\?)\s+/)
    .map((q) => q.trim())
    .filter((q) => q.length >= 15)
    .slice(0, 30);
}

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();
  const mapped = await sql`
    SELECT
      p.id,
      p.question_text AS "questionText",
      p.similarity_score AS "similarityScore",
      p.topic_id AS "topicId",
      t.title AS "topicTitle",
      d.title AS "documentTitle"
    FROM past_paper_questions p
    LEFT JOIN topics t ON t.id = p.topic_id
    JOIN documents d ON d.id = p.document_id
    WHERE p.student_id = ${student.id}
    ORDER BY p.similarity_score DESC
  `;

  return NextResponse.json({ mappedQuestions: mapped });
}

export async function POST() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sql = getDb();

    const topics = await sql<{ id: string; title: string; subtopics: string[] }[]>`
      SELECT id, title, subtopics FROM topics WHERE student_id = ${student.id}
    `;
    if (topics.length === 0) {
      return NextResponse.json(
        { error: "Generate your Topic Map first before mapping past papers." },
        { status: 400 }
      );
    }

    const pastPapers = await sql<{ id: string; title: string; rawText: string }[]>`
      SELECT id, title, raw_text AS "rawText"
      FROM documents
      WHERE student_id = ${student.id} AND doc_type = 'past_paper'
    `;
    if (pastPapers.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one Past Paper document first." },
        { status: 400 }
      );
    }

    const extracted: { documentId: string; text: string }[] = [];
    for (const paper of pastPapers) {
      const qs = extractQuestionsFromText(paper.rawText);
      for (const q of qs) {
        extracted.push({ documentId: paper.id, text: q });
      }
    }

    if (extracted.length === 0) {
      return NextResponse.json(
        { error: "Could not find any questions in your past paper documents." },
        { status: 400 }
      );
    }

    // Embed topics and past-paper questions, then match deterministically via cosine similarity
    const topicTexts = topics.map(
      (t) => `${t.title}: ${Array.isArray(t.subtopics) ? t.subtopics.join(", ") : ""}`
    );
    const [topicEmbeddings, questionEmbeddings] = await Promise.all([
      generateEmbeddings(topicTexts),
      generateEmbeddings(extracted.map((e) => e.text)),
    ]);

    await sql`DELETE FROM past_paper_questions WHERE student_id = ${student.id}`;
    await sql`UPDATE topics SET exam_frequency = 0 WHERE student_id = ${student.id}`;

    const frequencyCounts = new Map<string, number>();

    for (let i = 0; i < extracted.length; i++) {
      let bestTopicId: string | null = null;
      let bestScore = -1;

      for (let t = 0; t < topics.length; t++) {
        const sim = cosineSimilarity(questionEmbeddings[i], topicEmbeddings[t]);
        if (sim > bestScore) {
          bestScore = sim;
          bestTopicId = topics[t].id;
        }
      }

      // Low-confidence guard: only link if cosine similarity >= 0.35
      const matchedTopicId = bestScore >= 0.35 ? bestTopicId : null;
      if (matchedTopicId) {
        frequencyCounts.set(matchedTopicId, (frequencyCounts.get(matchedTopicId) ?? 0) + 1);
      }

      await sql`
        INSERT INTO past_paper_questions (student_id, document_id, topic_id, question_text, similarity_score)
        VALUES (${student.id}, ${extracted[i].documentId}, ${matchedTopicId}, ${extracted[i].text}, ${bestScore})
      `;
    }

    for (const [topicId, count] of frequencyCounts.entries()) {
      await sql`
        UPDATE topics SET exam_frequency = ${count}
        WHERE id = ${topicId} AND student_id = ${student.id}
      `;
    }

    const updatedTopics = await sql`
      SELECT id, title, subtopics, exam_frequency AS "examFrequency", created_at::text AS "createdAt"
      FROM topics
      WHERE student_id = ${student.id}
      ORDER BY created_at ASC
    `;

    const mapped = await sql`
      SELECT
        p.id,
        p.question_text AS "questionText",
        p.similarity_score AS "similarityScore",
        p.topic_id AS "topicId",
        t.title AS "topicTitle",
        d.title AS "documentTitle"
      FROM past_paper_questions p
      LEFT JOIN topics t ON t.id = p.topic_id
      JOIN documents d ON d.id = p.document_id
      WHERE p.student_id = ${student.id}
      ORDER BY p.similarity_score DESC
    `;

    return NextResponse.json({ topics: updatedTopics, mappedQuestions: mapped });
  } catch (err) {
    console.error("Past-paper mapping error:", err);
    return NextResponse.json(
      { error: "Failed to map past-paper questions." },
      { status: 500 }
    );
  }
}