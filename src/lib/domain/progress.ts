import type { NodeStatus } from "@/db/schema";
import { RESEARCH_PILLARS } from "@/lib/pillars";

export interface TopicTreeNode {
  topicId: string;
  title: string;
  content: string;
  status: NodeStatus;
  sortOrder: number;
  linkedIdeaCount: number;
  children: TopicTreeNode[];
  progress: number | null; // null means skipped
}

export interface PillarTreeNode {
  pillarId: string;
  order: number;
  title: string;
  guidingPrompts: string[];
  content: string;
  status: NodeStatus;
  topics: TopicTreeNode[];
  progress: number | null; // null means skipped
}

export interface IdeaProgressSummary {
  overallPercent: number;
  pillarSegments: Array<{
    pillarId: string;
    title: string;
    progress: number | null;
  }>;
}

const LEAF_PROGRESS: Record<NodeStatus, number | null> = {
  not_started: 0,
  in_progress: 0.5,
  done: 1,
  skipped: null,
};

/**
 * Computes bottom-up progress for a topic node:
 * - Leaf: not_started=0, in_progress=0.5, done=1, skipped=null
 * - Branch: average of non-skipped children; if all children are skipped, null.
 */
export function computeTopicProgress(node: {
  status: NodeStatus;
  children: TopicTreeNode[];
}): number | null {
  if (node.children.length === 0) {
    return LEAF_PROGRESS[node.status];
  }

  const childValues = node.children
    .map((c) => computeTopicProgress(c))
    .filter((v): v is number => v !== null);

  if (childValues.length === 0) {
    return null;
  }

  return childValues.reduce((sum, v) => sum + v, 0) / childValues.length;
}

/**
 * Computes progress for a Level 1 pillar:
 * - If it has placed topics, average of non-skipped placed roots.
 * - Otherwise, its own idea_pillars.status.
 */
export function computePillarProgress(
  status: NodeStatus,
  topics: TopicTreeNode[]
): number | null {
  if (topics.length === 0) {
    return LEAF_PROGRESS[status];
  }

  const rootValues = topics
    .map((t) => t.progress)
    .filter((v): v is number => v !== null);

  if (rootValues.length === 0) {
    return null;
  }

  return rootValues.reduce((sum, v) => sum + v, 0) / rootValues.length;
}

/**
 * Computes equal-weighted overall progress across non-skipped Level 1 pillars.
 */
export function computeIdeaProgress(
  pillars: Array<{ pillarId: string; title: string; progress: number | null }>
): IdeaProgressSummary {
  const nonSkipped = pillars.filter((p) => p.progress !== null);
  const overall =
    nonSkipped.length === 0
      ? 0
      : nonSkipped.reduce((sum, p) => sum + (p.progress ?? 0), 0) /
        nonSkipped.length;

  return {
    overallPercent: Math.round(overall * 100),
    pillarSegments: pillars,
  };
}

/**
 * Reconciles missing Level 1 pillars against RESEARCH_PILLARS in order.
 */
export function reconcilePillars(
  existing: Map<string, { content: string; status: NodeStatus }>,
  topicsByPillar: Map<string, TopicTreeNode[]>
): PillarTreeNode[] {
  return RESEARCH_PILLARS.map((cfg) => {
    const row = existing.get(cfg.id);
    const status: NodeStatus = row?.status ?? "not_started";
    const content = row?.content ?? "";
    const topics = topicsByPillar.get(cfg.id) ?? [];
    return {
      pillarId: cfg.id,
      order: cfg.order,
      title: cfg.title,
      guidingPrompts: cfg.guidingPrompts,
      content,
      status,
      topics,
      progress: computePillarProgress(status, topics),
    };
  });
}
