import { describe, expect, it } from "vitest";
import {
  computeIdeaProgress,
  computePillarProgress,
  computeTopicProgress,
  type TopicTreeNode,
} from "../progress";

function makeTopic(
  overrides: Partial<TopicTreeNode> = {}
): TopicTreeNode {
  return {
    topicId: "t1",
    title: "Topic",
    content: "",
    status: "not_started",
    sortOrder: 1000,
    linkedIdeaCount: 1,
    children: [],
    progress: 0,
    ...overrides,
  };
}

describe("recursive progress rollup", () => {
  it("computes leaf topic statuses accurately", () => {
    expect(computeTopicProgress({ status: "not_started", children: [] })).toBe(0);
    expect(computeTopicProgress({ status: "in_progress", children: [] })).toBe(0.5);
    expect(computeTopicProgress({ status: "done", children: [] })).toBe(1);
    expect(computeTopicProgress({ status: "skipped", children: [] })).toBeNull();
  });

  it("excludes skipped children and returns null if all children are skipped", () => {
    const branch = makeTopic({
      status: "done",
      children: [
        makeTopic({ topicId: "c1", status: "done" }),
        makeTopic({ topicId: "c2", status: "skipped" }),
        makeTopic({ topicId: "c3", status: "not_started" }),
      ],
    });
    expect(computeTopicProgress(branch)).toBe(0.5);

    const allSkipped = makeTopic({
      status: "done",
      children: [
        makeTopic({ topicId: "c1", status: "skipped" }),
        makeTopic({ topicId: "c2", status: "skipped" }),
      ],
    });
    expect(computeTopicProgress(allSkipped)).toBeNull();
  });

  it("computes pillar-weighted overall idea progress", () => {
    const p1 = computePillarProgress("done", []);
    const p2 = computePillarProgress("not_started", [
      makeTopic({ progress: 0.5 }),
    ]);
    const p3 = computePillarProgress("skipped", []);

    const summary = computeIdeaProgress([
      { pillarId: "p1", title: "P1", progress: p1 },
      { pillarId: "p2", title: "P2", progress: p2 },
      { pillarId: "p3", title: "P3", progress: p3 },
    ]);

    expect(summary.overallPercent).toBe(75);
  });
});
