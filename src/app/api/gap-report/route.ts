import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { getGroqFastModel } from "@/lib/ai/groq";
import { buildDeterministicGapReport } from "@/lib/diagnosis/gap-scorer";
import { ensureArray, type EvaluatedAnswer, type TopicScoreSummary } from "@/lib/quiz/types";

const reasonsSchema = z.object({
  reasons: z.array(
    z.object({
      topicId: z.string(),
      reason: z.string().min(10),
    })
  ),
});

async function fetchStudentGapInputs(studentId: string) {
  const sql = getDb();
  const [topics, attempts] = await Promise.all([
    sql<{ id: string; title: string; subtopics: string[] | string; examFrequency: number }[]>`
      SELECT id, title, subtopics, exam_frequency AS "examFrequency"
      FROM topics
      WHERE student_id = ${studentId}
      ORDER BY created_at ASC
    `,
    sql<
      {
        id: string;
        overallScore: number;
        topicScores: TopicScoreSummary[] | string;
        answers: EvaluatedAnswer[] | string;
      }[]
    >`
      SELECT
        id,
        overall_score AS "overallScore",
        topic_scores AS "topicScores",
        answers
      FROM quiz_attempts
      WHERE student_id = ${studentId}
      ORDER BY created_at DESC
      LIMIT 1
    `,
  ]);

  return { topics: Array.from(topics), latestAttempt: attempts[0] ?? null };
}

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { topics, latestAttempt } = await fetchStudentGapInputs(student.id);
  const report = buildDeterministicGapReport(topics, latestAttempt);
  return NextResponse.json(report);
}

export async function POST() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { topics, latestAttempt } = await fetchStudentGapInputs(student.id);
    if (topics.length === 0) {
      return NextResponse.json({ error: "No topics found." }, { status: 400 });
    }

    const report = buildDeterministicGapReport(topics, latestAttempt);
    if (!latestAttempt) {
      return NextResponse.json(report);
    }

    const answers = ensureArray(latestAttempt.answers);
    const contextLines = report.items
      .map((item) => {
        const topicAns = answers.filter((a) => a.topicId === item.topicId);
        const detail = topicAns
          .map(
            (a) =>
              `- Q: "${a.question}" | Score: ${a.score}/1 | Note: ${a.explanation}`
          )
          .join("\n");
        return `TopicID: ${item.topicId}\nTopic: ${item.topicTitle}\nStatus: ${item.status} (${item.scorePercentage ?? "Untested"}%)\nExam Frequency: ${item.examFrequency}\n${detail || "- No questions attempted for this topic."}`;
      })
      .join("\n\n");

    const { output } = await generateText({
      model: getGroqFastModel(),
      instructions:
        "You are a diagnostic study coach. Write a concise 1-2 sentence human-readable reason for each topic's Weak/Medium/Strong/Untested status using ONLY the quiz results provided. Do NOT change the status or invent facts.",
      prompt: `Write a clear diagnostic reason for each topic below:\n\n${contextLines}`,
      output: Output.object({ schema: reasonsSchema }),
    });

    const reasonMap = new Map(output.reasons.map((r) => [r.topicId, r.reason]));
    const enrichedItems = report.items.map((item) => ({
      ...item,
      reason: reasonMap.get(item.topicId) ?? item.reason,
    }));

    return NextResponse.json({
      summary: report.summary,
      items: enrichedItems,
    });
  } catch (err) {
    console.error("Gap report error:", err);
    return NextResponse.json(
      { error: "Failed to generate AI diagnostic reasons." },
      { status: 500 }
    );
  }
}