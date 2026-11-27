"use client";

import { useState } from "react";
import { Network, Sparkles, Pencil, Check, Trash2, Plus, BarChart3 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export interface TopicItem {
  id: string;
  title: string;
  subtopics: string[];
  examFrequency: number;
}

export interface MappedQuestionItem {
  id: string;
  questionText: string;
  similarityScore: number;
  topicId: string | null;
  topicTitle: string | null;
  documentTitle: string;
}

export function TopicMapManager({
  initialTopics,
  initialMapped,
}: {
  initialTopics: TopicItem[];
  initialMapped: MappedQuestionItem[];
}) {
  const [topics, setTopics] = useState<TopicItem[]>(initialTopics);
  const [mapped, setMapped] = useState<MappedQuestionItem[]>(initialMapped);
  const [generating, setGenerating] = useState(false);
  const [mapping, setMapping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtopics, setEditSubtopics] = useState("");

  const [newTopicTitle, setNewTopicTitle] = useState("");

  async function handleGenerateTopics(force = false) {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to generate topic map.");
        return;
      }
      setTopics(data.topics);
    } catch {
      setError("Network error generating topics.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleMapPastPapers() {
    setError(null);
    setMapping(true);
    try {
      const res = await fetch("/api/past-papers/map", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to map past papers.");
        return;
      }
      setTopics(data.topics);
      setMapped(data.mappedQuestions);
    } catch {
      setError("Network error mapping past papers.");
    } finally {
      setMapping(false);
    }
  }

  function startEdit(t: TopicItem) {
    setEditingId(t.id);
    setEditTitle(t.title);
    setEditSubtopics(Array.isArray(t.subtopics) ? t.subtopics.join(", ") : "");
  }

  async function saveEdit(id: string) {
    const subs = editSubtopics
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch(`/api/topics/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editTitle, subtopics: subs }),
    });
    if (res.ok) {
      const data = await res.json();
      setTopics((prev) => prev.map((t) => (t.id === id ? data.topic : t)));
      setEditingId(null);
    }
  }

  async function deleteTopic(id: string) {
    await fetch(`/api/topics/${id}`, { method: "DELETE" });
    setTopics((prev) => prev.filter((t) => t.id !== id));
  }

  async function addTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const res = await fetch("/api/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTopicTitle.trim(), subtopics: [] }),
    });
    if (res.ok) {
      const data = await res.json();
      setTopics((prev) => [...prev, data.topic]);
      setNewTopicTitle("");
    }
  }

  const chartData = topics.map((t) => ({
    name: t.title.length > 22 ? `${t.title.slice(0, 20)}…` : t.title,
    questions: t.examFrequency,
  }));

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Network className="h-4 w-4 text-indigo-600" />
                2. Syllabus Topic Map &amp; Past-Paper Frequency
              </CardTitle>
              <CardDescription>
                Extract topics from your syllabus, edit them, then link past-paper questions using
                embedding similarity.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleGenerateTopics(topics.length > 0)}
                disabled={generating}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                {generating
                  ? "Extracting..."
                  : topics.length > 0
                    ? "Regenerate Topics"
                    : "Generate Topic Map"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleMapPastPapers}
                disabled={mapping || topics.length === 0}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                {mapping ? "Mapping..." : "Map Past Papers"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          {topics.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Click <span className="font-medium text-indigo-600">Generate Topic Map</span> after
              uploading your syllabus or sample data.
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                {topics.map((t) => (
                  <div key={t.id} className="rounded-lg border border-slate-200 p-3">
                    {editingId === t.id ? (
                      <div className="space-y-2">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Topic title"
                        />
                        <Input
                          value={editSubtopics}
                          onChange={(e) => setEditSubtopics(e.target.value)}
                          placeholder="Comma-separated subtopics"
                        />
                        <Button type="button" size="sm" onClick={() => saveEdit(t.id)}>
                          <Check className="mr-1 h-3.5 w-3.5" /> Save
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                            <Badge variant="secondary" className="text-xs">
                              {t.examFrequency} past Qs
                            </Badge>
                          </div>
                          {Array.isArray(t.subtopics) && t.subtopics.length > 0 && (
                            <p className="mt-1 text-xs text-slate-600">{t.subtopics.join(" • ")}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(t)}
                            aria-label={`Edit ${t.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5 text-slate-500" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteTopic(t.id)}
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                <form onSubmit={addTopic} className="flex gap-2 pt-1">
                  <Input
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="Add missing topic manually..."
                  />
                  <Button type="submit" variant="outline" size="sm">
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add
                  </Button>
                </form>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-900">
                    Past-Paper Topic Frequency
                  </p>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="questions" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {mapped.length > 0 && (
                  <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Mapped Past-Paper Questions ({mapped.length})
                    </p>
                    {mapped.map((q) => (
                      <div key={q.id} className="rounded border border-slate-100 bg-slate-50 p-2 text-xs">
                        <p className="font-medium text-slate-800">{q.questionText}</p>
                        <div className="mt-1 flex items-center justify-between text-slate-500">
                          <span>
                            Topic:{" "}
                            <strong className="text-indigo-700">
                              {q.topicTitle ?? "Unmatched (low similarity)"}
                            </strong>
                          </span>
                          <span>Match: {(q.similarityScore * 100).toFixed(0)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}