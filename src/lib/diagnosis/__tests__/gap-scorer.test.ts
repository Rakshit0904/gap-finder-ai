import { describe, expect, it } from "vitest";
import {
  buildDeterministicGapReport,
  classifyGapStatus,
  computePriorityScore,
} from "@/lib/diagnosis/gap-scorer";
import { allocateStudyMinutes } from "@/lib/diagnosis/plan-allocator";

describe("classifyGapStatus", () => {
  it("classifies scores using deterministic thresholds", () => {
    expect(classifyGapStatus(null)).toBe("Untested");
    expect(classifyGapStatus(0)).toBe("Weak");
    expect(classifyGapStatus(49)).toBe("Weak");
    expect(classifyGapStatus(50)).toBe("Medium");
    expect(classifyGapStatus(79)).toBe("Medium");
    expect(classifyGapStatus(80)).toBe("Strong");
    expect(classifyGapStatus(100)).toBe("Strong");
  });
});

describe("computePriorityScore", () => {
  it("ranks Weak + high exam frequency above Medium/Strong", () => {
    const weakHighFreq = computePriorityScore("Weak", 20, 4);
    const mediumLowFreq = computePriorityScore("Medium", 60, 1);
    const strongHighFreq = computePriorityScore("Strong", 95, 4);

    expect(weakHighFreq).toBeGreaterThan(mediumLowFreq);
    expect(mediumLowFreq).toBeGreaterThan(strongHighFreq);
  });
});

describe("buildDeterministicGapReport", () => {
  it("counts Weak/Medium/Strong/Untested and sorts by priority", () => {
    const topics = [
      { id: "t1", title: "CPU Scheduling", subtopics: ["FCFS"], examFrequency: 1 },
      { id: "t2", title: "Deadlocks", subtopics: ["Coffman"], examFrequency: 3 },
      { id: "t3", title: "Paging", subtopics: ["TLB"], examFrequency: 2 },
    ];

    const attempt = {
      overallScore: 55,
      topicScores: [
        { topicId: "t1", topicTitle: "CPU Scheduling", correctCount: 1, totalCount: 1, percentage: 100 },
        { topicId: "t2", topicTitle: "Deadlocks", correctCount: 0, totalCount: 2, percentage: 0 },
      ],
      answers: [],
    };

    const report = buildDeterministicGapReport(topics, attempt);
    expect(report.summary).toEqual({
      weakCount: 1,
      mediumCount: 0,
      strongCount: 1,
      untestedCount: 1,
      overallScore: 55,
    });
    expect(report.items[0].topicId).toBe("t2"); // Weak + highest freq first
    expect(report.items[report.items.length - 1].topicId).toBe("t1"); // Strong last
  });
});

describe("allocateStudyMinutes", () => {
  it("gives more minutes to Weak high-priority topics", () => {
    const report = buildDeterministicGapReport(
      [
        { id: "t1", title: "Strong Topic", subtopics: [], examFrequency: 1 },
        { id: "t2", title: "Weak Topic", subtopics: [], examFrequency: 3 },
      ],
      {
        overallScore: 50,
        topicScores: [
          { topicId: "t1", topicTitle: "Strong Topic", correctCount: 1, totalCount: 1, percentage: 100 },
          { topicId: "t2", title: "Weak Topic", topicTitle: "Weak Topic", correctCount: 0, totalCount: 1, percentage: 0 } as never,
        ],
        answers: [],
      }
    );

    const plan = allocateStudyMinutes(report.items, 90);
    expect(plan[0].topicId).toBe("t2");
    expect(plan[0].allocatedMinutes).toBeGreaterThan(plan[1].allocatedMinutes);
  });
});