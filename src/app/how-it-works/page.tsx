import Link from "next/link";
import { Stethoscope, Database, Cpu, ShieldCheck, ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <Stethoscope className="h-5 w-5 text-indigo-600" />
          <span>GapFinder AI — Architecture &amp; Grounding</span>
        </div>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Workspace
        </Link>
      </div>

      <section className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Retrieval vs. Generation: How They Stay Separate
        </h1>
        <p className="text-slate-600">
          GapFinder AI treats studying like a medical diagnosis: retrieval decides what the AI is
          allowed to know, deterministic code handles scoring, and the LLM only phrases questions
          and explanations.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <Database className="mb-1 h-5 w-5 text-indigo-600" />
            <CardTitle className="text-base">1. Retrieval (Source of Truth)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <p>
              Uploaded PDFs and text are parsed in memory (<code>unpdf</code>), split into ~750-char
              chunks with <strong>file, chapter, section, and page</strong> metadata, embedded via{" "}
              <code>gemini-embedding-001</code>, and stored in Supabase <code>pgvector</code>.
            </p>
            <p>
              Used for: past-paper question mapping, selecting quiz context, and gating the{" "}
              <em>Explain This Topic</em> tutor.
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <ShieldCheck className="mb-1 h-5 w-5 text-emerald-600" />
            <CardTitle className="text-base">2. Deterministic Logic (No LLM)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <p>
              All grading math and thresholds run in pure TypeScript—never guessed by an LLM:
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>MCQ grading (exact match)</li>
              <li>Low-confidence refusal (&lt; 0.35 similarity)</li>
              <li>Gap thresholds: Weak &lt; 50%, Medium 50–79%, Strong &ge; 80%</li>
              <li>Revision priority &amp; minute allocation</li>
            </ul>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <Cpu className="mb-1 h-5 w-5 text-amber-600" />
            <CardTitle className="text-base">3. Generation (Groq + Zod)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <p>
              Groq models (via Vercel AI SDK v7) only phrase outputs strictly from retrieved chunks
              and are validated with Zod schemas:
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Syllabus → Topic Map extraction</li>
              <li>Quiz questions referencing <code>[CHUNK_N]</code> (server attaches citations)</li>
              <li>Short-answer grading against reference chunk</li>
              <li>Human-readable gap reasons &amp; study actions</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}