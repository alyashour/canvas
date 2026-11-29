import type Database from "better-sqlite3";
import type { AnnotationTargetType, CriteriaResult, NodeStatus } from "@/db/schema";
import {
  computeIdeaProgress,
  reconcilePillars,
  type IdeaProgressSummary,
  type PillarTreeNode,
  type TopicTreeNode,
} from "./progress";
import { buildTopicSubtree } from "./wiki-graph";

export interface CriterionScoreItem {
  criterionId: string;
  title: string;
  description: string;
  sortOrder: number;
  result: CriteriaResult;
}

export interface AnnotationItem {
  id: string;
  targetType: AnnotationTargetType;
  targetId: string;
  quote: string;
  anchorFrom: number | null;
  anchorTo: number | null;
  note: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  resolvedAt: number | null;
  createdAt: number;
}

export interface IdeaWorkspaceData {
  id: string;
  description: string;
  forkedFromIdeaId: string | null;
  forkedFromDescription: string | null;
  detailsContent: string;
  exploredAt: number | null;
  createdAt: number;
  updatedAt: number;
  isPinned: boolean;
  pillars: PillarTreeNode[];
  progress: IdeaProgressSummary;
  criteria: CriterionScoreItem[];
  annotations: AnnotationItem[];
}

export function loadIdeaWorkspace(
  sqlite: Database.Database,
  ideaId: string,
  userId: string
): IdeaWorkspaceData | null {
  const idea = sqlite
    .prepare(
      `SELECT i.id, i.description, i.forked_from_idea_id, p.description AS forked_from_description,
              i.details_content, i.explored_at, i.created_at, i.updated_at
       FROM ideas i
       LEFT JOIN ideas p ON p.id = i.forked_from_idea_id AND p.deleted_at IS NULL
       WHERE i.id = ? AND i.deleted_at IS NULL`
    )
    .get(ideaId) as
    | {
        id: string;
        description: string;
        forked_from_idea_id: string | null;
        forked_from_description: string | null;
        details_content: string;
        explored_at: number | null;
        created_at: number;
        updated_at: number;
      }
    | undefined;

  if (!idea) return null;

  const pinRow = sqlite
    .prepare(`SELECT 1 FROM idea_pins WHERE user_id = ? AND idea_id = ?`)
    .get(userId, ideaId);

  const pillarRows = sqlite
    .prepare(`SELECT pillar_id, content, status FROM idea_pillars WHERE idea_id = ?`)
    .all(ideaId) as Array<{ pillar_id: string; content: string; status: NodeStatus }>;

  const pillarMap = new Map(
    pillarRows.map((r) => [r.pillar_id, { content: r.content, status: r.status }])
  );

  const placements = sqlite
    .prepare(
      `SELECT pillar_id, topic_id, sort_order
       FROM idea_placements
       WHERE idea_id = ?
       ORDER BY sort_order ASC`
    )
    .all(ideaId) as Array<{ pillar_id: string; topic_id: string; sort_order: number }>;

  const allTopics = sqlite
    .prepare(`SELECT id, title, content FROM research_topics`)
    .all() as Array<{ id: string; title: string; content: string }>;
  const topicsById = new Map(allTopics.map((t) => [t.id, t]));

  const allEdges = sqlite
    .prepare(
      `SELECT parent_topic_id, child_topic_id, sort_order
       FROM topic_edges
       ORDER BY sort_order ASC`
    )
    .all() as Array<{ parent_topic_id: string; child_topic_id: string; sort_order: number }>;

  const edgesByParent = new Map<string, typeof allEdges>();
  for (const e of allEdges) {
    const list = edgesByParent.get(e.parent_topic_id) ?? [];
    list.push(e);
    edgesByParent.set(e.parent_topic_id, list);
  }

  const statusRows = sqlite
    .prepare(`SELECT topic_id, status FROM idea_topic_statuses WHERE idea_id = ?`)
    .all(ideaId) as Array<{ topic_id: string; status: NodeStatus }>;
  const statusByTopic = new Map(statusRows.map((s) => [s.topic_id, s.status]));

  const linkedCounts = sqlite
    .prepare(
      `SELECT ip.topic_id, COUNT(DISTINCT ip.idea_id) AS cnt
       FROM idea_placements ip
       JOIN ideas i ON i.id = ip.idea_id
       WHERE i.deleted_at IS NULL
       GROUP BY ip.topic_id`
    )
    .all() as Array<{ topic_id: string; cnt: number }>;
  const linkedCountByTopic = new Map(linkedCounts.map((c) => [c.topic_id, c.cnt]));

  const topicsByPillar = new Map<string, TopicTreeNode[]>();
  for (const p of placements) {
    const subtree = buildTopicSubtree(
      p.topic_id,
      p.sort_order,
      topicsById,
      edgesByParent,
      statusByTopic,
      linkedCountByTopic
    );
    if (!subtree) continue;
    const list = topicsByPillar.get(p.pillar_id) ?? [];
    list.push(subtree);
    topicsByPillar.set(p.pillar_id, list);
  }

  const pillars = reconcilePillars(pillarMap, topicsByPillar);
  const progress = computeIdeaProgress(
    pillars.map((p) => ({
      pillarId: p.pillarId,
      title: p.title,
      progress: p.progress,
    }))
  );

  const criteriaRows = sqlite
    .prepare(
      `SELECT c.id AS criterion_id, c.title, c.description, c.sort_order,
              COALESCE(cs.result, 'unsure') AS result
       FROM criteria c
       LEFT JOIN criteria_scores cs
         ON cs.criterion_id = c.id AND cs.idea_id = ?
       ORDER BY c.sort_order ASC`
    )
    .all(ideaId) as Array<{
    criterion_id: string;
    title: string;
    description: string;
    sort_order: number;
    result: CriteriaResult;
  }>;

  const annotationRows = sqlite
    .prepare(
      `SELECT a.id, a.target_type, a.target_id, a.quote, a.anchor_from, a.anchor_to,
              a.note, a.author_id, u.name AS author_name, u.avatar_initials AS author_initials,
              a.resolved_at, a.created_at
       FROM annotations a
       JOIN users u ON u.id = a.author_id
       WHERE (a.target_type = 'idea_details' AND a.target_id = ?)
          OR (a.target_type = 'idea_pillar' AND a.target_id LIKE ?)
          OR (a.target_type = 'research_topic')
       ORDER BY a.created_at ASC`
    )
    .all(ideaId, `${ideaId}:%`) as Array<{
    id: string;
    target_type: AnnotationTargetType;
    target_id: string;
    quote: string;
    anchor_from: number | null;
    anchor_to: number | null;
    note: string;
    author_id: string;
    author_name: string;
    author_initials: string;
    resolved_at: number | null;
    created_at: number;
  }>;

  return {
    id: idea.id,
    description: idea.description,
    forkedFromIdeaId: idea.forked_from_idea_id,
    forkedFromDescription: idea.forked_from_description,
    detailsContent: idea.details_content,
    exploredAt: idea.explored_at,
    createdAt: idea.created_at,
    updatedAt: idea.updated_at,
    isPinned: Boolean(pinRow),
    pillars,
    progress,
    criteria: criteriaRows.map((r) => ({
      criterionId: r.criterion_id,
      title: r.title,
      description: r.description,
      sortOrder: r.sort_order,
      result: r.result,
    })),
    annotations: annotationRows.map((a) => ({
      id: a.id,
      targetType: a.target_type,
      targetId: a.target_id,
      quote: a.quote,
      anchorFrom: a.anchor_from,
      anchorTo: a.anchor_to,
      note: a.note,
      authorId: a.author_id,
      authorName: a.author_name,
      authorInitials: a.author_initials,
      resolvedAt: a.resolved_at,
      createdAt: a.created_at,
    })),
  };
}
