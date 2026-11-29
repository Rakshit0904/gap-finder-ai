import { redirect } from "next/navigation";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { Navbar } from "@/components/layout/navbar";
import { MaterialManager, type DocumentSummary } from "@/components/upload/material-manager";
import {
  TopicMapManager,
  type TopicItem,
  type MappedQuestionItem,
} from "@/components/topics/topic-map-manager";
import { QuizRunner } from "@/components/quiz/quiz-runner";
import { GapReportCard } from "@/components/diagnosis/gap-report-card";
import { RevisionPlanCard } from "@/components/revision/revision-plan-card";
import { ExplainAssistant } from "@/components/explain/explain-assistant";
import { ProgressDashboard } from "@/components/progress/progress-dashboard";
import { buildDeterministicGapReport } from "@/lib/diagnosis/gap-scorer";
import type { RevisionPlanRecord } from "@/lib/diagnosis/plan-allocator";
import type { QuizAttemptRecord, QuizRecord } from "@/lib/quiz/types";

export default async function DashboardPage() {
  const student = await getCurrentStudent();
  if (!student) {
    redirect("/login");
  }

  const sql = getDb();

  const [docs, topics, mapped, quizzes, attempts, plans] = await Promise.all([
    sql<DocumentSummary[]>`
      SELECT
        id,
        title,
        doc_type AS "docType",
        chunk_count AS "chunkCount",
        created_at::text AS "createdAt"
      FROM documents
      WHERE student_id = ${student.id}
      ORDER BY created_at DESC
    `,
    sql<TopicItem[]>`
      SELECT
        id,
        title,
        subtopics,
        exam_frequency AS "examFrequency"
      FROM topics
      WHERE student_id = ${student.id}
      ORDER BY created_at ASC
    `,
    sql<MappedQuestionItem[]>`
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
    `,
    sql<QuizRecord[]>`
      SELECT id, title, questions, created_at::text AS "createdAt"
      FROM quizzes
      WHERE student_id = ${student.id}
      ORDER BY created_at DESC
    `,
    sql<QuizAttemptRecord[]>`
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
    sql<RevisionPlanRecord[]>`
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
    `,
  ]);

  const gapReport = buildDeterministicGapReport(topics, attempts[0] ?? null);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar studentName={student.name} studentEmail={student.email} />

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Study Diagnosis Workspace
          </h1>
          <p className="text-sm text-slate-600">
            Upload your syllabus, notes, and past papers—then map topics, take a diagnostic quiz, and
            get your revision plan.
          </p>
        </div>

        <MaterialManager initialDocs={docs} />
        <TopicMapManager initialTopics={topics} initialMapped={mapped} />
        <QuizRunner
          initialQuizzes={quizzes}
          initialAttempts={attempts}
          hasTopics={topics.length > 0}
        />
        <GapReportCard initialSummary={gapReport.summary} initialItems={gapReport.items} />
        <RevisionPlanCard initialPlan={plans[0] ?? null} hasTopics={topics.length > 0} />
        <ExplainAssistant topicTitles={topics.map((t) => t.title)} />
        <ProgressDashboard attempts={attempts} />
      </main>
    </div>
  );
}