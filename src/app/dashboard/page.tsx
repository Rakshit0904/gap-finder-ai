import { redirect } from "next/navigation";
import { getCurrentStudent } from "@/lib/auth/session";
import { Navbar } from "@/components/layout/navbar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardPage() {
  const student = await getCurrentStudent();
  if (!student) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar studentName={student.name} studentEmail={student.email} />

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {student.name}
          </h1>
          <p className="text-sm text-slate-600">
            Your study workspace is isolated to your account ({student.email}).
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base">Step 1: Study Materials</CardTitle>
              <CardDescription>Upload syllabus, notes, and past papers (Phase 3)</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-slate-500">Coming in the next step.</CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base">Step 2: Topic Map &amp; Quiz</CardTitle>
              <CardDescription>Syllabus breakdown and cited questions (Phases 4–5)</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-slate-500">Coming in Phases 4–5.</CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base">Step 3: Gap Report &amp; Plan</CardTitle>
              <CardDescription>Weak/Medium/Strong diagnosis &amp; revision (Phases 6–8)</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-slate-500">Coming in Phases 6–8.</CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}