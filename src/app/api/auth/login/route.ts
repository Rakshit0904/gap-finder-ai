import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { createSessionCookie, hashPassword, verifyPassword } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid email and password." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const password = parsed.data.password;
    const sql = getDb();

    // Auto-seed the demo account on first login so reviewers can always log in
    if (email === "demo@gapfinder.ai" && password === "demo1234") {
      const existing = await sql<{ id: string; email: string; name: string }[]>`
        SELECT id, email, name FROM students WHERE email = ${email} LIMIT 1
      `;

      let demoUser = existing[0];
      if (!demoUser) {
        const hash = await hashPassword("demo1234");
        const inserted = await sql<{ id: string; email: string; name: string }[]>`
          INSERT INTO students (email, name, password_hash)
          VALUES (${email}, ${"Demo Student"}, ${hash})
          RETURNING id, email, name
        `;
        demoUser = inserted[0];
      }

      await createSessionCookie(demoUser);
      return NextResponse.json({ student: demoUser });
    }

    const rows = await sql<{ id: string; email: string; name: string; password_hash: string }[]>`
      SELECT id, email, name, password_hash FROM students WHERE email = ${email} LIMIT 1
    `;
    const student = rows[0];

    if (!student || !(await verifyPassword(password, student.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await createSessionCookie({ id: student.id, email: student.email, name: student.name });
    return NextResponse.json({ student: { id: student.id, email: student.email, name: student.name } });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed. Check database connection." }, { status: 500 });
  }
}