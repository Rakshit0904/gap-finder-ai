import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { getGroqFastModel } from "@/lib/ai/groq";
import {
  ensureArray,
  type EvaluatedAnswer,
  type QuizQuestion,
  type TopicScoreSummary,
} from "@/lib/quiz/types";

const submitSchema = z.object({
  answers: z.record(z.string(), z.string()),
});

const shortEvalSchema = z.object({
  score: z.number().min(0).max(1),
  isCorrect: z.boolean(),
  explanation: z.string().min(5),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid answers payload." }, { status: 400 });
    }

    const sql = getDb();
    const quizRows = await sql<{ id: string; questions: QuizQuestion[] | string }[]>`
      SELECT id, questions
      FROM quizzes
      WHERE id = ${id} AND student_id = ${student.id}
      LIMIT 1
    `;
    const quiz = quizRows[0];
    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }

    const questions = ensureArray(quiz.questions);
    const evaluated: EvaluatedAnswer[] = [];

    for (const q of questions) {
      const studentAnswer = (parsed.data.answers[q.id] ?? "").trim();

      if (q.type === "mcq") {
        const isCorrect =
          studentAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();
        evaluated.push({
          questionId: q.id,
          topicId: q.topicId,
          topicTitle: q.topicTitle,
          type: "mcq",
          question: q.question,
          studentAnswer: studentAnswer || "(No answer)",
          correctAnswer: q.correctAnswer,
          score: isCorrect ? 1 : 0,
          isCorrect,
          explanation: isCorrect
            ? `Correct! Matches the source material (${q.citation.documentTitle}, p.${q.citation.pageNumber}).`
            : `Incorrect. The correct answer is "${q.correctAnswer}" based on ${q.citation.section}.`,
          citation: q.citation,
        });
      } else {
        if (!studentAnswer) {
          evaluated.push({
            questionId: q.id,
            topicId: q.topicId,
            topicTitle: q.topicTitle,
            type: "short",
            question: q.question,
            studentAnswer: "(No answer)",
            correctAnswer: q.correctAnswer,
            score: 0,
            isCorrect: false,
            explanation: `No answer provided. Reference answer: ${q.correctAnswer}`,
            citation: q.citation,
          });
          continue;
        }

        const { output } = await generateText({
          model: getGroqFastModel(),
          instructions:
            "Grade the student's short answer ONLY against the provided reference text. Set score to 1 (fully accurate), 0.5 (partially accurate), or 0 (incorrect/missing key concept). Explain concisely why it is right or wrong using only the reference text.",
          prompt: `Question: ${q.question}\nReference Text: ${q.citation.snippet}\nExpected Answer: ${q.correctAnswer}\nStudent Answer: ${studentAnswer}`,
          output: Output.object({ schema: shortEvalSchema }),
        });

        const snappedScore = output.score >= 0.75 ? 1 : output.score >= 0.35 ? 0.5 : 0;

        evaluated.push({
          questionId: q.id,
          topicId: q.topicId,
          topicTitle: q.topicTitle,
          type: "short",
          question: q.question,
          studentAnswer,
          correctAnswer: q.correctAnswer,
          score: snappedScore,
          isCorrect: snappedScore === 1,
          explanation: output.explanation,
          citation: q.citation,
        });
      }
    }

    const topicMap = new Map<
      string,
      { topicTitle: string; scoreSum: number; totalCount: number }
    >();
    let totalScoreSum = 0;

    for (const item of evaluated) {
      totalScoreSum += item.score;
      const prev = topicMap.get(item.topicId) ?? {
        topicTitle: item.topicTitle,
        scoreSum: 0,
        totalCount: 0,
      };
      prev.scoreSum += item.score;
      prev.totalCount += 1;
      topicMap.set(item.topicId, prev);
    }

    const topicScores: TopicScoreSummary[] = Array.from(topicMap.entries()).map(
      ([topicId, stats]) => ({
        topicId,
        topicTitle: stats.topicTitle,
        correctCount: stats.scoreSum,
        totalCount: stats.totalCount,
        percentage: Math.round((stats.scoreSum / stats.totalCount) * 100),
      })
    );

    const overallScore =
      evaluated.length > 0 ? Math.round((totalScoreSum / evaluated.length) * 100) : 0;

    const inserted = await sql`
      INSERT INTO quiz_attempts (quiz_id, student_id, answers, topic_scores, overall_score)
      VALUES (
        ${quiz.id},
        ${student.id},
        ${JSON.stringify(evaluated)}::jsonb,
        ${JSON.stringify(topicScores)}::jsonb,
        ${overallScore}
      )
      RETURNING
        id,
        quiz_id AS "quizId",
        overall_score AS "overallScore",
        topic_scores AS "topicScores",
        answers,
        created_at::text AS "createdAt"
    `;

    return NextResponse.json({ attempt: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Quiz submit error:", err);
    return NextResponse.json(
      { error: "Failed to evaluate quiz answers." },
      { status: 500 }
    );
  }
}