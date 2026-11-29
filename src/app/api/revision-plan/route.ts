import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { getGroqFastModel } from "@/lib/ai/groq";
import { buildDeterministicGapReport } from "@/lib/diagnosis/gap-scorer";
import { allocateStudyMinutes, type RevisionPlanItem } from "@/lib/diagnosis/plan-allocator";
import type { EvaluatedAnswer, TopicScoreSummary } from "@/lib/quiz/types";

const inputSchema = z.object({
  dailyMinutes: z.number().int().min(15).max(480),
});

const actionsSchema = z.object({
  actions: z.array(
    z.object({
      topicId: z.string(),
      focusAction: z.string().min(10),
    })
  ),
});

export async function GET() {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();
  const rows = await sql`
    SELECT
      id,
      attempt_id AS "attemptId",
      daily_minutes AS "dailyMinutes",
      plan_items AS "planItems",
      created_at::text AS "createdAt"
    FROM revision_plans
    WHERE student_id = ${student.id}
    ORDER BY created_at DESC
    LIMIT 1
  `;

  return NextResponse.json({ plan: rows[0] ?? null });
}

export async function POST(req: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({ dailyMinutes: 60 }));
    const parsed = inputSchema.safeParse({
      dailyMinutes: Number(body?.dailyMinutes ?? 60),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Daily study time must be between 15 and 480 minutes." },
        { status: 400 }
      );
    }

    const sql = getDb();
    const [topics, attempts] = await Promise.all([
      sql<{ id: string; title: string; subtopics: string[] | string; examFrequency: number }[]>`
        SELECT id, title, subtopics, exam_frequency AS "examFrequency"
        FROM topics
        WHERE student_id = ${student.id}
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
        WHERE student_id = ${student.id}
        ORDER BY created_at DESC
        LIMIT 1
      `,
    ]);

    if (topics.length === 0) {
      return NextResponse.json(
        { error: "Generate your Topic Map first before creating a revision plan." },
        { status: 400 }
      );
    }

    const latestAttempt = attempts[0] ?? null;
    const report = buildDeterministicGapReport(Array.from(topics), latestAttempt);
    const allocated = allocateStudyMinutes(report.items, parsed.data.dailyMinutes);

    const promptContext = report.items
      .map(
        (item, idx) =>
          `TopicID: ${item.topicId}\nRank: #${idx + 1}\nTopic: ${item.topicTitle}\nStatus: ${item.status}\nSubtopics: ${item.subtopics.join(", ")}\nAllocated: ${allocated[idx].allocatedMinutes} mins\nDiagnosis: ${item.reason}`
      )
      .join("\n\n");

    const { output } = await generateText({
      model: getGroqFastModel(),
      instructions:
        "You are an exam revision coach. Write a concrete, 1-2 sentence study action for each topic tailored to its diagnosis and subtopics (e.g., review specific mechanism + solve 2 practice questions). Keep priority order unchanged.",
      prompt: `Create targeted study actions for these prioritized topics:\n\n${promptContext}`,
      output: Output.object({ schema: actionsSchema }),
    });

    const actionMap = new Map(output.actions.map((a) => [a.topicId, a.focusAction]));

    const planItems: RevisionPlanItem[] = allocated.map((slot, idx) => ({
      ...slot,
      focusAction:
        actionMap.get(slot.topicId) ??
        `Review ${report.items[idx].subtopics.slice(0, 2).join(", ") || slot.topicTitle} in your notes and re-test.`,
    }));

    const inserted = await sql`
      INSERT INTO revision_plans (student_id, attempt_id, daily_minutes, plan_items)
      VALUES (
        ${student.id},
        ${latestAttempt?.id ?? null},
        ${parsed.data.dailyMinutes},
        ${JSON.stringify(planItems)}::jsonb
      )
      RETURNING
        id,
        attempt_id AS "attemptId",
        daily_minutes AS "dailyMinutes",
        plan_items AS "planItems",
        created_at::text AS "createdAt"
    `;

    return NextResponse.json({ plan: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Revision plan error:", err);
    return NextResponse.json(
      { error: "Failed to generate revision plan." },
      { status: 500 }
    );
  }
}