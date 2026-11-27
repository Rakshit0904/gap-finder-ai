import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";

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