import { ensureArray, type EvaluatedAnswer, type TopicScoreSummary } from "@/lib/quiz/types";

export type GapStatus = "Weak" | "Medium" | "Strong" | "Untested";

export interface GapReportItem {
  topicId: string;
  topicTitle: string;
  subtopics: string[];
  examFrequency: number;
  scorePercentage: number | null;
  correctCount: number;
  totalCount: number;
  status: GapStatus;
  priorityScore: number;
  reason: string;
}

export interface GapReportSummary {
  weakCount: number;
  mediumCount: number;
  strongCount: number;
  untestedCount: number;
  overallScore: number | null;
}

/**
 * Deterministic threshold classification (no LLM involved):
 * - Weak: < 50%
 * - Medium: 50% to 79%
 * - Strong: >= 80%
 * - Untested: no graded questions yet
 */
export function classifyGapStatus(percentage: number | null): GapStatus {
  if (percentage === null) return "Untested";
  if (percentage < 50) return "Weak";
  if (percentage < 80) return "Medium";
  return "Strong";
}

/**
 * Deterministic priority score for ordering revision:
 * Higher weakness + higher past-paper frequency = higher priority.
 */
export function computePriorityScore(
  status: GapStatus,
  percentage: number | null,
  examFrequency: number
): number {
  const weaknessWeight =
    status === "Weak"
      ? 100 - (percentage ?? 0)
      : status === "Medium"
        ? 60 - (percentage ?? 50) * 0.4
        : status === "Untested"
          ? 45
          : 10;

  return Math.round(weaknessWeight + examFrequency * 12);
}

export function buildDeterministicGapReport(
  topics: { id: string; title: string; subtopics: string[] | string; examFrequency: number }[],
  latestAttempt: {
    overallScore: number;
    topicScores: TopicScoreSummary[] | string;
    answers: EvaluatedAnswer[] | string;
  } | null
): { summary: GapReportSummary; items: GapReportItem[] } {
  const topicScores = latestAttempt ? ensureArray(latestAttempt.topicScores) : [];
  const answers = latestAttempt ? ensureArray(latestAttempt.answers) : [];

  const scoreByTopic = new Map<string, TopicScoreSummary>();
  for (const ts of topicScores) {
    scoreByTopic.set(ts.topicId, ts);
  }

  const items: GapReportItem[] = topics.map((t) => {
    const score = scoreByTopic.get(t.id);
    const pct = score ? score.percentage : null;
    const status = classifyGapStatus(pct);
    const priorityScore = computePriorityScore(status, pct, t.examFrequency);

    const topicAnswers = answers.filter((a) => a.topicId === t.id);
    const missed = topicAnswers.filter((a) => a.score < 1);

    let defaultReason = "Not tested yet in a diagnostic quiz.";
    if (score) {
      if (status === "Strong") {
        defaultReason = `Scored ${pct}% (${score.correctCount}/${score.totalCount}) with solid understanding of key concepts.`;
      } else if (missed.length > 0) {
        defaultReason = `Scored ${pct}% (${score.correctCount}/${score.totalCount}). Missed: "${missed[0].question.slice(0, 90)}..."`;
      } else {
        defaultReason = `Scored ${pct}% (${score.correctCount}/${score.totalCount}). Needs reinforcement.`;
      }
    }

    return {
      topicId: t.id,
      topicTitle: t.title,
      subtopics: ensureArray(t.subtopics),
      examFrequency: t.examFrequency,
      scorePercentage: pct,
      correctCount: score?.correctCount ?? 0,
      totalCount: score?.totalCount ?? 0,
      status,
      priorityScore,
      reason: defaultReason,
    };
  });

  // Sort highest priority first
  items.sort((a, b) => b.priorityScore - a.priorityScore);

  const summary: GapReportSummary = {
    weakCount: items.filter((i) => i.status === "Weak").length,
    mediumCount: items.filter((i) => i.status === "Medium").length,
    strongCount: items.filter((i) => i.status === "Strong").length,
    untestedCount: items.filter((i) => i.status === "Untested").length,
    overallScore: latestAttempt ? latestAttempt.overallScore : null,
  };

  return { summary, items };
}