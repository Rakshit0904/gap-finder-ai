import { NextResponse } from "next/server";
import { streamText } from "ai";
import { z } from "zod";
import { getCurrentStudent } from "@/lib/auth/session";
import { getGroqFastModel } from "@/lib/ai/groq";
import { retrieveRelevantChunks } from "@/lib/rag/retrieve";

const explainSchema = z.object({
  question: z.string().min(3, "Please enter a question or topic."),
});

export async function POST(req: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = explainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question." },
        { status: 400 }
      );
    }

    // Strict retrieval gate before any LLM call
    const retrieval = await retrieveRelevantChunks(student.id, parsed.data.question, {
      topK: 4,
      minSimilarity: 0.35,
    });

    if (retrieval.lowConfidence || retrieval.chunks.length === 0) {
      return NextResponse.json({
        covered: false,
        message: "This isn't covered in your uploaded material.",
        citations: [],
      });
    }

    const contextText = retrieval.chunks
      .map(
        (c, i) =>
          `[Source ${i + 1}: ${c.documentTitle} | ${c.chapter} | ${c.section} | Page ${c.pageNumber}]\n${c.content}`
      )
      .join("\n\n");

    const citations = retrieval.chunks.map((c) => ({
      chunkId: c.id,
      documentTitle: c.documentTitle,
      chapter: c.chapter,
      section: c.section,
      pageNumber: c.pageNumber,
      similarity: Math.round(c.similarity * 100),
    }));

    const result = streamText({
      model: getGroqFastModel(),
      instructions:
        "You are a grounded study tutor. Explain the student's question in clear, concise plain-text paragraphs using ONLY the provided source excerpts. Do NOT use Markdown formatting (no ** asterisks, no # headings, no pipe tables). Refer to sources naturally like [Source 1]. If a sub-question is not in the excerpts, say so clearly.",
      prompt: `Student Question: ${parsed.data.question}\n\nUploaded Material Excerpts:\n${contextText}`,
    });

    // Encode citations safely in a response header so the client displays verified metadata
    const encodedCitations = encodeURIComponent(JSON.stringify(citations));

    return result.toTextStreamResponse({
      headers: {
        "X-GapFinder-Covered": "true",
        "X-GapFinder-Citations": encodedCitations,
      },
    });
  } catch (err) {
    console.error("Explain route error:", err);
    return NextResponse.json(
      { error: "Failed to generate explanation." },
      { status: 500 }
    );
  }
}