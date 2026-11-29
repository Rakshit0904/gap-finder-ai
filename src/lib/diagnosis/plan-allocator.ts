import type { GapReportItem, GapStatus } from "@/lib/diagnosis/gap-scorer";

export interface RevisionPlanItem {
  topicId: string;
  topicTitle: string;
  status: GapStatus;
  examFrequency: number;
  priorityRank: number;
  allocatedMinutes: number;
  focusAction: string;
}

export interface RevisionPlanRecord {
  id: string;
  attemptId: string | null;
  dailyMinutes: number;
  planItems: RevisionPlanItem[];
  createdAt: string;
}

/**
 * Deterministically distributes available dailyMinutes across topics
 * weighted by each topic's priorityScore (Weak + high exam frequency first).
 */
export function allocateStudyMinutes(
  items: GapReportItem[],
  dailyMinutes: number
): Omit<RevisionPlanItem, "focusAction">[] {
  if (items.length === 0) return [];

  const safeMinutes = Math.max(15, Math.min(480, Math.round(dailyMinutes)));
  const totalWeight = items.reduce((sum, i) => sum + Math.max(1, i.priorityScore), 0);

  return items.map((item, idx) => {
    const weight = Math.max(1, item.priorityScore);
    const rawMins = Math.round((weight / totalWeight) * safeMinutes);
    return {
      topicId: item.topicId,
      topicTitle: item.topicTitle,
      status: item.status,
      examFrequency: item.examFrequency,
      priorityRank: idx + 1,
      allocatedMinutes: Math.max(5, rawMins),
    };
  });
}