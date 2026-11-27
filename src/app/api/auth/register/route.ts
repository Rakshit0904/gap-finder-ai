import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { createSessionCookie, hashPassword } from "@/lib/auth/session";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const sql = getDb();

    const existing = await sql`SELECT id FROM students WHERE email = ${email} LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const hash = await hashPassword(parsed.data.password);
    const inserted = await sql<{ id: string; email: string; name: string }[]>`
      INSERT INTO students (email, name, password_hash)
      VALUES (${email}, ${parsed.data.name.trim()}, ${hash})
      RETURNING id, email, name
    `;

    const student = inserted[0];
    await createSessionCookie(student);
    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}