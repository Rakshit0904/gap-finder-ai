"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, ClipboardCheck, Sparkles, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ensureArray, type QuizAttemptRecord, type QuizRecord } from "@/lib/quiz/types";

export function QuizRunner({
  initialQuizzes,
  initialAttempts,
  hasTopics,
}: {
  initialQuizzes: QuizRecord[];
  initialAttempts: QuizAttemptRecord[];
  hasTopics: boolean;
}) {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>(initialQuizzes);
  const [attempts, setAttempts] = useState<QuizAttemptRecord[]>(initialAttempts);
  const [activeQuiz, setActiveQuiz] = useState<QuizRecord | null>(initialQuizzes[0] ?? null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [latestAttempt, setLatestAttempt] = useState<QuizAttemptRecord | null>(
    initialAttempts[0] ?? null
  );
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onNewQuiz(e: Event) {
      const quiz = (e as CustomEvent<QuizRecord>).detail;
      if (!quiz) return;
      setQuizzes((prev) => [quiz, ...prev]);
      setActiveQuiz(quiz);
      setAnswers({});
      setLatestAttempt(null);
    }
    window.addEventListener("gapfinder:new-quiz", onNewQuiz);
    return () => window.removeEventListener("gapfinder:new-quiz", onNewQuiz);
  }, []);

  async function handleGenerateQuiz() {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to generate quiz.");
        return;
      }
      setQuizzes((prev) => [data.quiz, ...prev]);
      setActiveQuiz(data.quiz);
      setAnswers({});
      setLatestAttempt(null);
    } catch {
      setError("Network error generating quiz.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/quizzes/${activeQuiz.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to grade quiz.");
        return;
      }
      setAttempts((prev) => [data.attempt, ...prev]);
      setLatestAttempt(data.attempt);
      router.refresh();
    } catch {
      setError("Network error grading quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card id="quiz-section" className="border-slate-200 bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-indigo-600" />
              3. Grounded Diagnostic Quiz ({attempts.length} attempts)
            </CardTitle>
            <CardDescription>
              Questions are generated strictly from your uploaded notes with exact source citations.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleGenerateQuiz}
            disabled={generating || !hasTopics}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            {generating ? "Generating Quiz..." : "Generate Diagnostic Quiz"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}

        {!activeQuiz ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            {hasTopics
              ? "Click Generate Diagnostic Quiz to test yourself on your uploaded notes."
              : "Generate your Topic Map in Step 2 first."}
          </div>
        ) : (
          <div className="space-y-6">
            {quizzes.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Saved quizzes:</span>
                {quizzes.slice(0, 4).map((qz) => (
                  <Button
                    key={qz.id}
                    type="button"
                    size="sm"
                    variant={activeQuiz.id === qz.id ? "default" : "outline"}
                    onClick={() => {
                      setActiveQuiz(qz);
                      setAnswers({});
                      setLatestAttempt(null);
                    }}
                    className="h-7 text-xs"
                  >
                    {qz.title}
                  </Button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitQuiz} className="space-y-4">
              {ensureArray(activeQuiz.questions).map((q, index) => (
                <div key={q.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                      Question {index + 1} • {q.topicTitle}
                    </span>
                    <Badge variant="secondary" className="text-xs">
                      {q.type === "mcq" ? "MCQ" : "Short Answer"}
                    </Badge>
                  </div>

                  <p className="text-sm font-medium text-slate-900">{q.question}</p>

                  {q.type === "mcq" && q.options ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const checked = answers[q.id] === opt;
                        return (
                          <label
                            key={opt}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition ${
                              checked
                                ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              value={opt}
                              checked={checked}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className="accent-indigo-600"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <Textarea
                      rows={2}
                      value={answers[q.id] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Write a concise 1-2 sentence answer..."
                    />
                  )}

                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                    Source: {q.citation.documentTitle} • {q.citation.chapter} •{" "}
                    {q.citation.section} • Page {q.citation.pageNumber}
                  </p>
                </div>
              ))}

              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-indigo-600 hover:bg-indigo-700"
              >
                {submitting ? "Evaluating Answers..." : "Submit Quiz for Diagnosis"}
              </Button>
            </form>

            {latestAttempt && (
              <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Evaluation Results
                  </h3>
                  <Badge className="bg-indigo-600 text-white">
                    Score: {latestAttempt.overallScore}%
                  </Badge>
                </div>

                {ensureArray(latestAttempt.answers).map((ans, idx) => (
                  <div key={ans.questionId} className="rounded-lg border border-slate-200 bg-white p-3 text-sm space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-900">
                        Q{idx + 1}. {ans.question}
                      </p>
                      {ans.score === 1 ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      <strong>Your answer:</strong> {ans.studentAnswer}
                    </p>
                    <p className="text-xs text-slate-700">{ans.explanation}</p>
                    <p className="text-xs text-slate-500">
                      Citation: {ans.citation.documentTitle} • {ans.citation.chapter} •{" "}
                      {ans.citation.section} • p.{ans.citation.pageNumber}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}