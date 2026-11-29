"use client";

import { useState } from "react";
import { Stethoscope, Sparkles, AlertTriangle, CheckCircle2, MinusCircle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { GapReportItem, GapReportSummary, GapStatus } from "@/lib/diagnosis/gap-scorer";

const STATUS_STYLES: Record<GapStatus, string> = {
  Weak: "bg-red-100 text-red-800 border-red-200",
  Medium: "bg-amber-100 text-amber-800 border-amber-200",
  Strong: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Untested: "bg-slate-100 text-slate-700 border-slate-200",
};

function StatusIcon({ status }: { status: GapStatus }) {
  if (status === "Weak") return <AlertTriangle className="h-4 w-4 text-red-600" />;
  if (status === "Medium") return <MinusCircle className="h-4 w-4 text-amber-600" />;
  if (status === "Strong") return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  return <HelpCircle className="h-4 w-4 text-slate-400" />;
}

export function GapReportCard({
  initialSummary,
  initialItems,
}: {
  initialSummary: GapReportSummary;
  initialItems: GapReportItem[];
}) {
  const [summary, setSummary] = useState<GapReportSummary>(initialSummary);
  const [items, setItems] = useState<GapReportItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyzeReasons() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/gap-report", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to analyze gap reasons.");
        return;
      }
      setSummary(data.summary);
      setItems(data.items);
    } catch {
      setError("Network error generating gap report.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Stethoscope className="h-4 w-4 text-indigo-600" />
              4. Diagnostic Gap Report
            </CardTitle>
            <CardDescription>
              Deterministic scoring (Weak &lt; 50%, Medium 50–79%, Strong &ge; 80%) ordered by
              weakness + exam frequency.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAnalyzeReasons}
            disabled={loading || items.length === 0 || summary.overallScore === null}
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
            {loading ? "Writing Reasons..." : "Explain Gap Reasons with AI"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-xs font-medium text-red-700">Weak Topics</p>
            <p className="text-2xl font-bold text-red-900">{summary.weakCount}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-medium text-amber-700">Medium Topics</p>
            <p className="text-2xl font-bold text-amber-900">{summary.mediumCount}</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-medium text-emerald-700">Strong Topics</p>
            <p className="text-2xl font-bold text-emerald-900">{summary.strongCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Untested</p>
            <p className="text-2xl font-bold text-slate-900">{summary.untestedCount}</p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Generate your Topic Map and complete a Diagnostic Quiz to see your gap report.
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.topicId}
                className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusIcon status={item.status} />
                    <span className="text-sm font-semibold text-slate-900">{item.topicTitle}</span>
                    <Badge variant="outline" className={`text-xs ${STATUS_STYLES[item.status]}`}>
                      {item.status}
                    </Badge>
                    {item.scorePercentage !== null && (
                      <span className="text-xs font-medium text-slate-700">
                        {item.scorePercentage}% ({item.correctCount}/{item.totalCount})
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      • {item.examFrequency} past Qs
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{item.reason}</p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                    Priority: {item.priorityScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}