# GapFinder AI — Find What the Student Doesn't Know

GapFinder AI is an Ed-Tech diagnostic study application built with **Next.js 16 (App Router)**, **Vercel AI SDK v7**, **Groq**, **Google Gemini Embeddings**, and **Supabase `pgvector`**. Instead of waiting for students to ask questions, it works like a doctor for studying: it maps a syllabus, links past-paper exam frequency, quizzes the student strictly from their uploaded material with citations, diagnoses Weak/Medium/Strong gaps deterministically, and prescribes an adaptive revision plan with a re-test loop.

## Demo Credentials
- **Email:** `demo@gapfinder.ai`
- **Password:** `demo1234`
*(A 1-click **"Fill Demo Credentials"** button on `/login` and a 1-click **"Load Sample OS Data"** button in Section 1 let reviewers test the complete flow immediately.)*

## End-to-End Flow
`Upload Material` → `Topic Map` → `Past-Paper Mapping` → `Diagnostic Quiz` → `Gap Report` → `Revision Plan` → `Targeted Re-test` → `Progress Dashboard`

## Architecture

```mermaid
flowchart TD
    U[Student Browser / Next.js UI] --> A[Next.js App Router API Routes]
    A --> Auth[Signed HTTP-only Cookie Auth]
    A --> PDF[In-Memory Parser: unpdf]
    PDF --> Chunk[Metadata Chunker: File / Chapter / Section / Page]
    Chunk --> Emb[Google AI Studio: gemini-embedding-001 768d]
    Emb --> DB[(Supabase Postgres + pgvector)]
    A --> Det[Deterministic Logic: Cosine Sim / MCQ Grade / Gap Thresholds / Time Allocator]
    DB --> Det
    Det --> Groq[Groq LLM via Vercel AI SDK v7 + Zod]
    Groq --> A
