"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, RotateCcw, Sparkles, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ensureArray } from "@/lib/quiz/types";
import type { RevisionPlanRecord } from "@/lib/diagnosis/plan-allocator";

const STATUS_BADGE: Record<string, string> = {
  Weak: "bg-red-100 text-red-800 border-red-200",
  Medium: "bg-amber-100 text-amber-800 border-amber-200",
  Strong: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Untested: "bg-slate-100 text-slate-700 border-slate-200",
};

export function RevisionPlanCard({
  initialPlan,
  hasTopics,
}: {
  initialPlan: RevisionPlanRecord | null;
  hasTopics: boolean;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState<RevisionPlanRecord | null>(initialPlan);
  const [dailyMinutes, setDailyMinutes] = useState<number>(initialPlan?.dailyMinutes ?? 60);
  const [generating, setGenerating] = useState(false);
  const [retestingId, setRetestingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retestMessage, setRetestMessage] = useState<string | null>(null);

  async function handleGeneratePlan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRetestMessage(null);
    setGenerating(true);

    try {
      const res = await fetch("/api/revision-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dailyMinutes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to build revision plan.");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Network error building revision plan.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleRetest(topicIds: string[], label: string) {
    setError(null);
    setRetestMessage(null);
    const key = topicIds.length === 1 ? topicIds[0] : "weak_all";
    setRetestingId(key);

    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicIds,
          title: `Re-test: ${label} (${new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create re-test quiz.");
        return;
      }
      window.dispatchEvent(new CustomEvent("gapfinder:new-quiz", { detail: data.quiz }));
      document.getElementById("quiz-section")?.scrollIntoView({ behavior: "smooth" });
      setRetestMessage(
        `Created "${data.quiz.title}" in Section 3 above—ready to take!`
      );
      router.refresh();
    } catch {
      setError("Network error creating re-test.");
    } finally {
      setRetestingId(null);
    }
  }

  const items = plan ? ensureArray(plan.planItems) : [];
  const weakOrMediumIds = items
    .filter((i) => i.status === "Weak" || i.status === "Medium" || i.status === "Untested")
    .map((i) => i.topicId);

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-indigo-600" />
              5. Personalized Revision Plan &amp; Re-test Loop
            </CardTitle>
            <CardDescription>
              Ordered by weakness and past-paper frequency, scaled to your daily study time.
            </CardDescription>
          </div>

          <form onSubmit={handleGeneratePlan} className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="dailyMinutes" className="text-xs">
                Daily mins
              </Label>
              <Input
                id="dailyMinutes"
                type="number"
                min={15}
                max={480}
                step={15}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="h-8 w-24 text-sm"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={generating || !hasTopics}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              {generating ? "Building..." : plan ? "Update Plan" : "Generate Revision Plan"}
            </Button>
          </form>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        {retestMessage && (
          <p className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800">
            {retestMessage}
          </p>
        )}

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Enter your daily study minutes and click{" "}
            <span className="font-medium text-indigo-600">Generate Revision Plan</span>.
          </div>
        ) : (
          <div className="space-y-3">
            {weakOrMediumIds.length > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50/60 px-4 py-2.5">
                <p className="text-xs font-medium text-indigo-900">
                  Finished revising? Take a targeted re-test on your {weakOrMediumIds.length}{" "}
                  weak/medium/untested topics.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleRetest(weakOrMediumIds, "Weak Areas")}
                  disabled={retestingId !== null}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {retestingId === "weak_all" ? "Creating..." : "Re-test Weak Areas"}
                </Button>
              </div>
            )}

            {items.map((item) => (
              <div
                key={item.topicId}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800">
                      #{item.priorityRank}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{item.topicTitle}</span>
                    <Badge
                      variant="outline"
                      className={`text-xs ${STATUS_BADGE[item.status] ?? ""}`}
                    >
                      {item.status}
                    </Badge>
                    <span className="flex items-center gap-1 text-xs font-medium text-slate-600">
                      <Clock className="h-3 w-3" /> {item.allocatedMinutes} min
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{item.focusAction}</p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleRetest([item.topicId], item.topicTitle)}
                  disabled={retestingId !== null}
                  className="shrink-0 text-xs"
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  {retestingId === item.topicId ? "Creating..." : "Re-test Topic"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}