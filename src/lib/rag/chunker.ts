import type { ExtractedPage } from "@/lib/rag/extract";

export interface TextChunk {
  chunkIndex: number;
  content: string;
  chapter: string;
  section: string;
  pageNumber: number;
}

const CHAPTER_REGEX = /^(?:#+\s*)?(?:chapter|unit|module|part)\s+\d+[^\n]*/im;
const SECTION_REGEX = /^(?:#+\s*)?(?:\d+\.\d+(?:\.\d+)?|section\s+\d+)[^\n]*/im;

/**
 * Splits extracted pages into overlapping ~750-char chunks while tracking
 * the latest chapter/section heading and exact page number for citations.
 */
export function chunkPages(pages: ExtractedPage[], maxChars = 750, overlap = 120): TextChunk[] {
  const chunks: TextChunk[] = [];
  let currentChapter = "General";
  let currentSection = "Overview";
  let chunkIndex = 0;

  for (const page of pages) {
    const paragraphs = page.text
      .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z0-9#])/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = "";

    for (const para of paragraphs) {
      const chapMatch = para.match(CHAPTER_REGEX);
      if (chapMatch) {
        currentChapter = chapMatch[0].replace(/^#+\s*/, "").slice(0, 80);
      }
      const secMatch = para.match(SECTION_REGEX);
      if (secMatch) {
        currentSection = secMatch[0].replace(/^#+\s*/, "").slice(0, 80);
      }

      if (buffer.length + para.length + 1 > maxChars && buffer.length > 0) {
        chunks.push({
          chunkIndex: chunkIndex++,
          content: buffer.trim(),
          chapter: currentChapter,
          section: currentSection,
          pageNumber: page.pageNumber,
        });
        const tail = buffer.slice(Math.max(0, buffer.length - overlap));
        buffer = `${tail} ${para}`.trim();
      } else {
        buffer = buffer ? `${buffer} ${para}` : para;
      }
    }

    if (buffer.trim().length > 0) {
      chunks.push({
        chunkIndex: chunkIndex++,
        content: buffer.trim(),
        chapter: currentChapter,
        section: currentSection,
        pageNumber: page.pageNumber,
      });
    }
  }

  return chunks;
}