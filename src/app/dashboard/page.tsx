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

export default async function DashboardPage() {
  const student = await getCurrentStudent();
  if (!student) {
    redirect("/login");
  }

  const sql = getDb();

  const [docs, topics, mapped] = await Promise.all([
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
  ]);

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
      </main>
    </div>
  );
}