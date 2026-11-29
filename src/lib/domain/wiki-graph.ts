import type Database from "better-sqlite3";
import type { NodeStatus } from "@/db/schema";
import { computeTopicProgress, type TopicTreeNode } from "./progress";

export class CycleDetectedError extends Error {
  constructor(parentTopicId: string, childTopicId: string) {
    super(
      `Cannot link ${childTopicId} under ${parentTopicId}: cycle detected`
    );
    this.name = "CycleDetectedError";
  }
}

/**
 * Verifies that adding edge (parentTopicId -> childTopicId) will not create a cycle.
 * Returns true if parentTopicId is already reachable from childTopicId.
 */
export function wouldCreateCycle(
  sqlite: Database.Database,
  parentTopicId: string,
  childTopicId: string
): boolean {
  if (parentTopicId === childTopicId) return true;

  const row = sqlite
    .prepare(
      `
      WITH RECURSIVE reachable(id) AS (
        SELECT ?
        UNION
        SELECT te.child_topic_id
        FROM topic_edges te
        JOIN reachable r ON te.parent_topic_id = r.id
      )
      SELECT 1 AS found FROM reachable WHERE id = ? LIMIT 1
    `
    )
    .get(childTopicId, parentTopicId) as { found: number } | undefined;

  return Boolean(row?.found);
}

/**
 * Inserts a directed edge (parentTopicId -> childTopicId) after cycle check.
 */
export function addTopicEdge(
  sqlite: Database.Database,
  parentTopicId: string,
  childTopicId: string,
  sortOrder?: number
): void {
  if (wouldCreateCycle(sqlite, parentTopicId, childTopicId)) {
    throw new CycleDetectedError(parentTopicId, childTopicId);
  }

  const order =
    sortOrder ??
    ((
      sqlite
        .prepare(
          `SELECT COALESCE(MAX(sort_order), 0) + 1000 AS next_order FROM topic_edges WHERE parent_topic_id = ?`
        )
        .get(parentTopicId) as { next_order: number }
    ).next_order ?? 1000);

  sqlite
    .prepare(
      `INSERT INTO topic_edges (parent_topic_id, child_topic_id, sort_order) VALUES (?, ?, ?)`
    )
    .run(parentTopicId, childTopicId, order);
}

interface RawTopicRow {
  id: string;
  title: string;
  content: string;
}

interface RawEdgeRow {
  parent_topic_id: string;
  child_topic_id: string;
  sort_order: number;
}

/**
 * Builds a nested TopicTreeNode subtree for a given root topicId in an idea's context.
 */
export function buildTopicSubtree(
  rootTopicId: string,
  rootSortOrder: number,
  topicsById: Map<string, RawTopicRow>,
  edgesByParent: Map<string, RawEdgeRow[]>,
  statusByTopic: Map<string, NodeStatus>,
  linkedCountByTopic: Map<string, number>,
  visited = new Set<string>()
): TopicTreeNode | null {
  if (visited.has(rootTopicId)) return null;
  const topic = topicsById.get(rootTopicId);
  if (!topic) return null;

  const nextVisited = new Set(visited);
  nextVisited.add(rootTopicId);

  const childEdges = edgesByParent.get(rootTopicId) ?? [];
  const children = childEdges
    .map((edge) =>
      buildTopicSubtree(
        edge.child_topic_id,
        edge.sort_order,
        topicsById,
        edgesByParent,
        statusByTopic,
        linkedCountByTopic,
        nextVisited
      )
    )
    .filter((n): n is TopicTreeNode => n !== null);

  const status = statusByTopic.get(rootTopicId) ?? "not_started";
  const progress = computeTopicProgress({ status, children });

  return {
    topicId: topic.id,
    title: topic.title,
    content: topic.content,
    status,
    sortOrder: rootSortOrder,
    linkedIdeaCount: linkedCountByTopic.get(rootTopicId) ?? 1,
    children,
    progress,
  };
}
