export interface Citation {
  chunkId: string;
  documentTitle: string;
  chapter: string;
  section: string;
  pageNumber: number;
  snippet: string;
}

export interface QuizQuestion {
  id: string;
  topicId: string;
  topicTitle: string;
  type: "mcq" | "short";
  question: string;
  options?: string[];
  correctAnswer: string;
  citation: Citation;
}

export interface QuizRecord {
  id: string;
  title: string;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface EvaluatedAnswer {
  questionId: string;
  topicId: string;
  topicTitle: string;
  type: "mcq" | "short";
  question: string;
  studentAnswer: string;
  correctAnswer: string;
  score: number; // 1 = correct, 0.5 = partial, 0 = wrong
  isCorrect: boolean;
  explanation: string;
  citation: Citation;
}

export interface TopicScoreSummary {
  topicId: string;
  topicTitle: string;
  correctCount: number;
  totalCount: number;
  percentage: number;
}

export interface QuizAttemptRecord {
  id: string;
  quizId: string;
  overallScore: number;
  topicScores: TopicScoreSummary[];
  answers: EvaluatedAnswer[];
  createdAt: string;
}

export function ensureArray<T>(value: T[] | string | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}