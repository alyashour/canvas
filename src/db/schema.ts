import {
  sqliteTable,
  text,
  integer,
  real,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

export type NodeStatus = "not_started" | "in_progress" | "done" | "skipped";
export type CriteriaResult = "pass" | "unsure" | "fail";
export type AnnotationTargetType = "idea_details" | "idea_pillar" | "research_topic";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  avatarInitials: text("avatar_initials").notNull(),
  avatarColor: text("avatar_color").notNull(),
  passwordHash: text("password_hash"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: integer("created_at").notNull(),
});

export const ideas = sqliteTable(
  "ideas",
  {
    id: text("id").primaryKey(),
    description: text("description").notNull(),
    forkedFromIdeaId: text("forked_from_idea_id"),
    detailsContent: text("details_content").notNull().default(""),
    exploredAt: integer("explored_at"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    deletedAt: integer("deleted_at"),
  },
  (t) => [
    index("idx_ideas_updated_at").on(t.updatedAt),
    index("idx_ideas_forked_from").on(t.forkedFromIdeaId),
  ]
);

export const ideaPins = sqliteTable(
  "idea_pins",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ideaId] })]
);

export const ideaActivity = sqliteTable(
  "idea_activity",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastActiveAt: integer("last_active_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.userId] })]
);

export const ideaPillars = sqliteTable(
  "idea_pillars",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    pillarId: text("pillar_id").notNull(),
    content: text("content").notNull().default(""),
    status: text("status").$type<NodeStatus>().notNull().default("not_started"),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => users.id),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.pillarId] })]
);

export const researchTopics = sqliteTable("research_topics", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id),
  updatedBy: text("updated_by")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const topicEdges = sqliteTable(
  "topic_edges",
  {
    parentTopicId: text("parent_topic_id")
      .notNull()
      .references(() => researchTopics.id, { onDelete: "cascade" }),
    childTopicId: text("child_topic_id")
      .notNull()
      .references(() => researchTopics.id, { onDelete: "cascade" }),
    sortOrder: real("sort_order").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.parentTopicId, t.childTopicId] }),
    index("idx_topic_edges_parent").on(t.parentTopicId, t.sortOrder),
    index("idx_topic_edges_child").on(t.childTopicId),
  ]
);

export const ideaPlacements = sqliteTable(
  "idea_placements",
  {
    id: text("id").primaryKey(),
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    pillarId: text("pillar_id").notNull(),
    topicId: text("topic_id")
      .notNull()
      .references(() => researchTopics.id, { onDelete: "cascade" }),
    sortOrder: real("sort_order").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("uq_idea_placements_triple").on(t.ideaId, t.pillarId, t.topicId),
    index("idx_idea_placements_idea").on(t.ideaId, t.pillarId, t.sortOrder),
    index("idx_idea_placements_topic").on(t.topicId),
  ]
);

export const ideaTopicStatuses = sqliteTable(
  "idea_topic_statuses",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => researchTopics.id, { onDelete: "cascade" }),
    status: text("status").$type<NodeStatus>().notNull().default("not_started"),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => users.id),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.topicId] })]
);

export const criteria = sqliteTable("criteria", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  sortOrder: real("sort_order").notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const criteriaScores = sqliteTable(
  "criteria_scores",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    criterionId: text("criterion_id")
      .notNull()
      .references(() => criteria.id, { onDelete: "cascade" }),
    result: text("result").$type<CriteriaResult>().notNull().default("unsure"),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => users.id),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.criterionId] })]
);

export const annotations = sqliteTable(
  "annotations",
  {
    id: text("id").primaryKey(),
    targetType: text("target_type").$type<AnnotationTargetType>().notNull(),
    targetId: text("target_id").notNull(),
    quote: text("quote").notNull().default(""),
    anchorFrom: integer("anchor_from"),
    anchorTo: integer("anchor_to"),
    note: text("note").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    resolvedAt: integer("resolved_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("idx_annotations_target").on(t.targetType, t.targetId)]
);
