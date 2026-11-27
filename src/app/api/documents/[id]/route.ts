import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const sql = getDb();

  const rows = await sql<{ id: string; title: string; docType: string; rawText: string }[]>`
    SELECT id, title, doc_type AS "docType", raw_text AS "rawText"
    FROM documents
    WHERE id = ${id} AND student_id = ${student.id}
    LIMIT 1
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({ document: rows[0] });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const sql = getDb();

  await sql`
    DELETE FROM documents
    WHERE id = ${id} AND student_id = ${student.id}
  `;

  return NextResponse.json({ ok: true });
}