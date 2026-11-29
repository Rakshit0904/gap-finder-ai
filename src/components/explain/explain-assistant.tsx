"use client";

import { useState } from "react";
import { MessageSquareText, Send, BookOpen, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ExplainCitation {
  chunkId: string;
  documentTitle: string;
  chapter: string;
  section: string;
  pageNumber: number;
  similarity: number;
}

export function ExplainAssistant({ topicTitles }: { topicTitles: string[] }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<ExplainCitation[]>([]);
  const [notCovered, setNotCovered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function askQuestion(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setError(null);
    setAnswer("");
    setCitations([]);
    setNotCovered(false);
    setLoading(true);

    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to explain topic.");
          return;
        }
        if (data.covered === false) {
          setNotCovered(true);
          setAnswer(data.message);
          return;
        }
      }

      const rawCitations = res.headers.get("X-GapFinder-Citations");
      if (rawCitations) {
        try {
          setCitations(JSON.parse(decodeURIComponent(rawCitations)));
        } catch {
          setCitations([]);
        }
      }

      if (!res.body) {
        setError("Empty response stream.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setAnswer((prev) => prev + chunk);
      }
    } catch {
      setError("Network error contacting tutor.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    askQuestion(question);
  }

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquareText className="h-4 w-4 text-indigo-600" />
          6. Explain-This-Topic Assistant (Strictly Grounded)
        </CardTitle>
        <CardDescription>
          Answers ONLY from your uploaded material with citations. Out-of-scope questions are
          refused.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {topicTitles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Quick ask:</span>
            {topicTitles.slice(0, 4).map((title) => (
              <Button
                key={title}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={loading}
                onClick={() => {
                  const q = `Explain ${title} clearly`;
                  setQuestion(q);
                  askQuestion(q);
                }}
              >
                {title}
              </Button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about a topic in your notes (or test with 'Explain quantum gravity')..."
            disabled={loading}
          />
          <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
            <Send className="mr-1.5 h-4 w-4" />
            {loading ? "Thinking..." : "Ask"}
          </Button>
        </form>

        {error && <p className="text-sm font-medium text-red-600">{error}</p>}

        {answer && (
          <div
            className={`rounded-lg border p-4 text-sm leading-relaxed ${
              notCovered
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-slate-200 bg-slate-50 text-slate-800"
            }`}
          >
            {notCovered && (
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 text-amber-700" />
                Low Retrieval Confidence
              </div>
            )}
            <p className="whitespace-pre-wrap">{answer}</p>

            {citations.length > 0 && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <BookOpen className="h-3.5 w-3.5" />
                  Verified Sources Used:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {citations.map((c, idx) => (
                    <Badge key={c.chunkId} variant="secondary" className="text-xs font-normal">
                      [{idx + 1}] {c.documentTitle} • {c.section} • p.{c.pageNumber} ({c.similarity}%)
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}