"use client";

import { TrendingUp } from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ensureArray, type QuizAttemptRecord } from "@/lib/quiz/types";

export function ProgressDashboard({ attempts }: { attempts: QuizAttemptRecord[] }) {
  // Attempts arrive newest-first from DB; reverse for chronological chart
  const chronological = [...attempts].reverse();

  const attemptTrendData = chronological.map((a, idx) => ({
    attempt: `Attempt ${idx + 1}`,
    score: a.overallScore,
  }));

  // Compute Before (first seen score) vs After (latest seen score) per topic
  const topicFirst = new Map<string, { title: string; score: number }>();
  const topicLatest = new Map<string, { title: string; score: number }>();

  for (const attempt of chronological) {
    for (const ts of ensureArray(attempt.topicScores)) {
      if (!topicFirst.has(ts.topicId)) {
        topicFirst.set(ts.topicId, { title: ts.topicTitle, score: ts.percentage });
      }
      topicLatest.set(ts.topicId, { title: ts.topicTitle, score: ts.percentage });
    }
  }

  const beforeAfterData = Array.from(topicFirst.entries()).map(([topicId, first]) => {
    const latest = topicLatest.get(topicId) ?? first;
    return {
      topic: first.title.length > 18 ? `${first.title.slice(0, 16)}…` : first.title,
      Before: first.score,
      After: latest.score,
    };
  });

  const firstScore = chronological[0]?.overallScore ?? null;
  const latestScore = chronological[chronological.length - 1]?.overallScore ?? null;
  const delta =
    firstScore !== null && latestScore !== null ? latestScore - firstScore : null;

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              7. Progress Dashboard
            </CardTitle>
            <CardDescription>
              Score improvement across quiz attempts and topic-wise Before vs. After strength.
            </CardDescription>
          </div>

          {latestScore !== null && (
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Attempts: {attempts.length}
              </span>
              <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                Latest: {latestScore}%
              </span>
              {delta !== null && attempts.length > 1 && (
                <span
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    delta >= 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {delta >= 0 ? `+${delta}%` : `${delta}%`} change
                </span>
              )}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {attempts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Submit your first Diagnostic Quiz (and a Re-test) to see your progress charts here.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="mb-3 text-sm font-semibold text-slate-900">
                Score Progression Across Attempts
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={attemptTrendData} margin={{ top: 5, right: 15, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="attempt" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="mb-3 text-sm font-semibold text-slate-900">
                Topic-Wise Strength (Before vs. After)
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={beforeAfterData} margin={{ top: 5, right: 10, left: -15, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Before" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="After" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}