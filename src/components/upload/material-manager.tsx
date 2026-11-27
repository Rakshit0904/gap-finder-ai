"use client";

import { useState } from "react";
import { Eye, FileUp, Sparkles, Trash2, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export interface DocumentSummary {
  id: string;
  title: string;
  docType: "syllabus" | "notes" | "past_paper";
  chunkCount: number;
  createdAt: string;
}

const DOC_TYPE_LABELS: Record<DocumentSummary["docType"], string> = {
  syllabus: "Syllabus",
  notes: "Notes / Textbook",
  past_paper: "Past Paper",
};

export function MaterialManager({ initialDocs }: { initialDocs: DocumentSummary[] }) {
  const [docs, setDocs] = useState<DocumentSummary[]>(initialDocs);
  const [docType, setDocType] = useState<DocumentSummary["docType"]>("notes");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<{ title: string; rawText: string } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  async function refreshDocs() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const data = await res.json();
      setDocs(data.documents);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("docType", docType);
      if (title.trim()) formData.append("title", title.trim());
      if (file) formData.append("file", file);
      if (pastedText.trim()) formData.append("pastedText", pastedText.trim());

      const res = await fetch("/api/documents", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }

      setTitle("");
      setFile(null);
      setPastedText("");
      setSuccess(`Uploaded "${data.document.title}" (${data.document.chunkCount} chunks indexed).`);
      await refreshDocs();
    } catch {
      setError("Network error while uploading.");
    } finally {
      setUploading(false);
    }
  }

  async function handleLoadSample() {
    setError(null);
    setSuccess(null);
    setLoadingSample(true);
    try {
      const res = await fetch("/api/documents/sample", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load sample data.");
        return;
      }
      setSuccess(
        data.createdCount > 0
          ? `Loaded ${data.createdCount} sample Operating Systems files into your library.`
          : "Sample Operating Systems files are already in your library."
      );
      await refreshDocs();
    } catch {
      setError("Network error loading sample data.");
    } finally {
      setLoadingSample(false);
    }
  }

  async function handleView(id: string) {
    setError(null);
    setLoadingPreviewId(id);
    try {
      const res = await fetch(`/api/documents/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load document text.");
        return;
      }
      setPreviewDoc({ title: data.document.title, rawText: data.document.rawText });
    } catch {
      setError("Network error loading document text.");
    } finally {
      setLoadingPreviewId(null);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    await refreshDocs();
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">1. Upload Study Material</CardTitle>
                <CardDescription>
                  Add a syllabus, lecture notes, or past paper (.pdf, .txt, .md, or paste text).
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLoadSample}
                disabled={loadingSample || uploading}
                className="shrink-0 border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {loadingSample ? "Loading..." : "Load Sample OS Data"}
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="docType">Material Type</Label>
                  <select
                    id="docType"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as DocumentSummary["docType"])}
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="syllabus">Syllabus</option>
                    <option value="notes">Notes / Textbook</option>
                    <option value="past_paper">Past Paper</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="title">Title (optional)</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. OS Unit 2 Notes"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="file">Upload File (PDF / TXT / MD, max 4 MB)</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".pdf,.txt,.md"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="pastedText">Or Paste Text Directly</Label>
                <Textarea
                  id="pastedText"
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste syllabus topics, lecture notes, or past exam questions..."
                />
              </div>

              {error && <p className="text-sm font-medium text-red-600">{error}</p>}
              {success && <p className="text-sm font-medium text-emerald-700">{success}</p>}

              <Button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700"
                disabled={uploading || loadingSample}
              >
                <FileUp className="mr-2 h-4 w-4" />
                {uploading ? "Extracting & Embedding..." : "Upload & Index Material"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-base">Your Indexed Library ({docs.length})</CardTitle>
            <CardDescription>
              Only these files are used for retrieval, quizzes, and explanations.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {docs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No materials uploaded yet. Upload a PDF/text or click{" "}
                <span className="font-medium text-indigo-600">Load Sample OS Data</span> to start.
              </div>
            ) : (
              <ul className="space-y-2">
                {docs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{doc.title}</p>
                        <div className="mt-0.5 flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {DOC_TYPE_LABELS[doc.docType]}
                          </Badge>
                          <span className="text-xs text-slate-500">{doc.chunkCount} chunks</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleView(doc.id)}
                        disabled={loadingPreviewId === doc.id}
                        aria-label={`View ${doc.title}`}
                        className="text-slate-500 hover:text-indigo-600"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h2 className="truncate text-base font-semibold text-slate-900">{previewDoc.title}</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <pre className="overflow-y-auto whitespace-pre-wrap p-5 font-sans text-sm leading-relaxed text-slate-700">
              {previewDoc.rawText}
            </pre>
          </div>
        </div>
      )}
    </>
  );
}