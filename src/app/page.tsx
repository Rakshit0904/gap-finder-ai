import Link from "next/link";
import { ArrowRight, Stethoscope, FileText, Target, TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const steps = [
  {
    icon: FileText,
    title: "1. Upload Material",
    description: "Add your syllabus, lecture notes, and past papers. Everything stays scoped to your files.",
  },
  {
    icon: Stethoscope,
    title: "2. Diagnostic Quiz",
    description: "Take a short quiz grounded in your notes with exact file, chapter, and page citations.",
  },
  {
    icon: Target,
    title: "3. Gap Report",
    description: "See Weak, Medium, and Strong topics scored deterministically with clear explanations.",
  },
  {
    icon: TrendingUp,
    title: "4. Revision & Re-test",
    description: "Follow a prioritized study plan based on weakness and exam frequency, then track progress.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-12">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold tracking-tight text-slate-900">
          <Stethoscope className="h-5 w-5 text-indigo-600" />
          <span>GapFinder AI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/api/health" className="text-sm text-slate-500 hover:text-slate-900">
            Health
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Demo Login
          </Link>
        </div>
      </header>

      <section className="my-16 space-y-6">
        <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
          Study Diagnosis, Not Just Q&amp;A
        </Badge>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Find what you don&apos;t know before the exam does.
        </h1>
        <p className="max-w-2xl text-lg text-slate-600">
          Students often revise what they already know. GapFinder AI maps your syllabus, links past-paper
          frequency, tests you strictly from your uploaded material, and prescribes a focused revision plan.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/login"
            className={cn(buttonVariants({ size: "lg" }), "bg-indigo-600 hover:bg-indigo-700")}
          >
            Start Diagnosis <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <Link href="/how-it-works" className={buttonVariants({ variant: "outline", size: "lg" })}>
            How Retrieval &amp; AI Work
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <Card key={step.title} className="border-slate-200 bg-white">
              <CardHeader className="pb-2">
                <Icon className="mb-2 h-5 w-5 text-indigo-600" />
                <CardTitle className="text-base">{step.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600">{step.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <footer className="mt-16 border-t border-slate-200 pt-6 text-xs text-slate-500">
        GapFinder AI — Grounded RAG Diagnostics with Vercel AI SDK &amp; Groq
      </footer>
    </main>
  );
}