# Canvas — Data Domain & SQLite Schema

> **Storage:** Local-first **SQLite** (`PRAGMA foreign_keys = ON`) with **last-write-wins + autosave** (`⌘S` immediate flush).  
> **Core Rule:** Every Level 2+ research node is a `ResearchTopic` in the shared wiki. Ideas attach subtrees via `IdeaPlacement` and track per-idea progress via `IdeaTopicStatus`. Forking an idea copies its placements and statuses rather than duplicating nodes.

---

## 1. Entity Relationship Overview

```text
User ──┬──< IdeaPin >── Idea ──< IdeaPillar (6 fixed from RESEARCH_PILLARS)
       │                 │
       │                 ├──< IdeaPlacement >──┐
       │                 ├──< IdeaTopicStatus >┼── ResearchTopic ──< TopicEdge >── ResearchTopic
       │                 └──< CriteriaScore >── Criterion
       │
       ├──< IdeaActivity >── Idea
       └──< Annotation (margin notes on IdeaDetails, IdeaPillar, or ResearchTopic)
```

---

## 2. Domain Entities & Rules

### Users, Pins & Activity
- **`User`**: Closed set of 3 admin collaborators (`email`, `name`, `avatar_initials`, `avatar_color`, `is_active`).
- **`IdeaPin`**: Per-user (`(user_id, idea_id)`). Pinning an idea only affects the current user's view.
- **`IdeaActivity`**: Tracks `(idea_id, user_id, last_active_at)` so Home can display recent collaborator avatars.

### Auth & Identity (Cloudflare Access)
- **Edge Gate:** Public traffic enters through **Cloudflare Tunnel** (`cloudflared`) to an app server bound strictly to `127.0.0.1`, behind a **Cloudflare Access** policy allowing only the 3 admin emails.
- **Request Verification:** Every route and API endpoint verifies the `Cf-Access-Jwt-Assertion` JWT signature and audience tag, extracts the authenticated `email`, and looks up an active row in `users` (`is_active = 1`). Missing/invalid JWTs or unknown/inactive emails fail closed (`401`/`403`).
- **No Local Credentials:** SQLite stores no passwords or session tokens; `Sign out` redirects to Cloudflare's `/cdn-cgi/access/logout`.

### Ideas & Level 1 Pillars
- **`Idea`**: Starts with a single-sentence `description`. `explored_at` is `NULL` while in `New` state and set when the idea enters `Explore`. `forked_from_idea_id` records parent lineage. `details_content` stores **Idea Details** (target buyer, key product decisions, diagrams).
- **`IdeaPillar`**: Keyed by `(idea_id, pillar_id)` against the 6 fixed entries in `RESEARCH_PILLARS`. Missing rows reconcile to `'not_started'` on load and are created lazily on first edit.

### Shared Wiki Graph
- **`ResearchTopic`**: Canonical knowledge node (`id`, `title`, `content`). Editing `title` or `content` updates every idea that links it.
- **`TopicEdge`**: Ordered directed edges `(parent_topic_id, child_topic_id, sort_order)` supporting infinite nesting.
  - **Cycle prevention:** `parent_topic_id != child_topic_id`, and before inserting `(P, C)`, a recursive CTE verifies `P` is not already reachable from `C`.

### Idea ↔ Wiki Attachment & Progress
- **`IdeaPlacement`**: Attaches a `ResearchTopic` root under an idea's Level 1 `pillar_id` (`(idea_id, pillar_id, topic_id)`). Linking a topic attaches its entire `TopicEdge` subtree; unlinking deletes only the `IdeaPlacement`.
- **`IdeaTopicStatus`**: Keyed by `(idea_id, topic_id)`. Any topic in a linked subtree without a row defaults to `'not_started'`, so adding a child to a shared topic automatically surfaces as `'not_started'` in every linked idea.

### Global Criteria & Annotations
- **`Criterion`**: Shared ordered list (`sort_order`) evaluated across all explored ideas.
- **`CriteriaScore`**: Keyed by `(idea_id, criterion_id)` with `result` in `'pass' | 'unsure' | 'fail'`.
- **`Annotation`**: Shared ink-underline margin notes anchored to `idea_details`, `idea_pillar`, or `research_topic` via `(target_type, target_id)` and character offsets (`anchor_from`, `anchor_to`, `quote`).

---

## 3. SQLite DDL

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  avatar_color TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  forked_from_idea_id TEXT REFERENCES ideas(id) ON DELETE SET NULL,
  details_content TEXT NOT NULL DEFAULT '',
  explored_at INTEGER,
  created_by TEXT NOT NULL REFERENCES users(id),
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE idea_pins (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, idea_id)
);

CREATE TABLE idea_activity (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_active_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, user_id)
);

CREATE TABLE idea_pillars (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  pillar_id TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'done', 'skipped')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, pillar_id)
);

CREATE TABLE research_topics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL REFERENCES users(id),
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE topic_edges (
  parent_topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  child_topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  sort_order REAL NOT NULL,
  PRIMARY KEY (parent_topic_id, child_topic_id),
  CHECK (parent_topic_id != child_topic_id)
);

CREATE TABLE idea_placements (
  id TEXT PRIMARY KEY,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  pillar_id TEXT NOT NULL,
  topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  sort_order REAL NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (idea_id, pillar_id, topic_id)
);

CREATE TABLE idea_topic_statuses (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'done', 'skipped')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, topic_id)
);

CREATE TABLE criteria (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order REAL NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE criteria_scores (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  criterion_id TEXT NOT NULL REFERENCES criteria(id) ON DELETE CASCADE,
  result TEXT NOT NULL DEFAULT 'unsure'
    CHECK (result IN ('pass', 'unsure', 'fail')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, criterion_id)
);

CREATE TABLE annotations (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL
    CHECK (target_type IN ('idea_details', 'idea_pillar', 'research_topic')),
  target_id TEXT NOT NULL,
  quote TEXT NOT NULL DEFAULT '',
  anchor_from INTEGER,
  anchor_to INTEGER,
  note TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  resolved_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Indexes for common read & tree-traversal paths
CREATE INDEX idx_ideas_updated_at ON ideas(updated_at DESC);
CREATE INDEX idx_ideas_forked_from ON ideas(forked_from_idea_id);
CREATE INDEX idx_topic_edges_parent ON topic_edges(parent_topic_id, sort_order);
CREATE INDEX idx_topic_edges_child ON topic_edges(child_topic_id);
CREATE INDEX idx_idea_placements_idea ON idea_placements(idea_id, pillar_id, sort_order);
CREATE INDEX idx_idea_placements_topic ON idea_placements(topic_id);
CREATE INDEX idx_annotations_target ON annotations(target_type, target_id);
```

---

## 4. Key Domain Operations

### Fork Idea (Single Transaction)
1. Insert a new `ideas` row with the new `description`, `forked_from_idea_id = source.id`, copied `details_content`, and `explored_at = now`.
2. Copy `idea_pillars`, `idea_placements` (linking the same `topic_id`s), `idea_topic_statuses`, and `criteria_scores` from `source.id`.

### Recursive Progress Rollup (Computed at Read Time)
Progress is derived from the tree rather than stored, preventing stale caches when shared topics gain new children:
- **Leaf:** `not_started = 0`, `in_progress = 0.5`, `done = 1.0`, `skipped = excluded`.
- **Branch topic:** Average of non-skipped `topic_edges` children; if all children are `skipped`, the branch is `skipped`.
- **Level 1 pillar:** If it has `idea_placements`, average of its non-skipped placed roots; otherwise its own `idea_pillars.status`.
- **Overall idea %:** Equal-weighted average across non-skipped Level 1 pillars (rendered as the segmented progress bar).

### Autosave & `⌘S` (Last-Write-Wins)
- Content edits (`ideas.details_content`, `idea_pillars.content`, `research_topics.content`) debounce autosave and flush immediately on `⌘S`, updating `updated_at`, `updated_by`, and `idea_activity`.
