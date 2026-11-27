import { extractText } from "unpdf";

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

/**
 * Extracts text page-by-page from a PDF or plain text/markdown buffer.
 * Runs 100% in memory (no local filesystem writes, safe for Vercel).
 */
export async function extractPagesFromFile(
  fileName: string,
  buffer: ArrayBuffer
): Promise<ExtractedPage[]> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    const raw = new TextDecoder("utf-8").decode(buffer).trim();
    if (raw.length < 20) {
      throw new Error("The text file is too short or empty.");
    }
    // Split long text files on explicit "---PAGE---" markers if present, else ~2500-char virtual pages
    if (raw.includes("---PAGE---")) {
      return raw
        .split("---PAGE---")
        .map((p, idx) => ({ pageNumber: idx + 1, text: p.trim() }))
        .filter((p) => p.text.length > 0);
    }
    const pages: ExtractedPage[] = [];
    for (let i = 0; i < raw.length; i += 2500) {
      pages.push({ pageNumber: pages.length + 1, text: raw.slice(i, i + 2500).trim() });
    }
    return pages;
  }

  if (lower.endsWith(".pdf")) {
    try {
      const { text } = await extractText(new Uint8Array(buffer), { mergePages: false });
      const pageList = Array.isArray(text) ? text : [String(text ?? "")];
      const pages = pageList
        .map((t, idx) => ({ pageNumber: idx + 1, text: t.replace(/\s+/g, " ").trim() }))
        .filter((p) => p.text.length > 0);

      const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);
      if (pages.length === 0 || totalChars < 30) {
        throw new Error(
          "Could not extract readable text from this PDF (it may be scanned images or encrypted). Please upload a text-based PDF or paste text."
        );
      }
      return pages;
    } catch (err) {
      if (err instanceof Error && err.message.includes("Could not extract readable text")) {
        throw err;
      }
      throw new Error("Failed to parse PDF. Make sure the file is a valid, unencrypted PDF.");
    }
  }

  throw new Error("Unsupported file type. Please upload a .pdf, .txt, or .md file.");
}