import { redirect } from "next/navigation";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { Navbar } from "@/components/layout/navbar";
import { MaterialManager, type DocumentSummary } from "@/components/upload/material-manager";

export default async function DashboardPage() {
  const student = await getCurrentStudent();
  if (!student) {
    redirect("/login");
  }

  const sql = getDb();
  const docs = await sql<DocumentSummary[]>`
    SELECT
      id,
      title,
      doc_type AS "docType",
      chunk_count AS "chunkCount",
      created_at::text AS "createdAt"
    FROM documents
    WHERE student_id = ${student.id}
    ORDER BY created_at DESC
  `;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar studentName={student.name} studentEmail={student.email} />

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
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
      </main>
    </div>
  );
}