# Startup Research "Canvas" Design System

## Purpose

Canvas gives a group of friends the tools to create, explore, and read startup ideas. This document is the structured source of truth for product concepts, workflows, and data decisions. New details are integrated into the relevant section; unresolved choices stay marked as open rather than being guessed.

## Product scope

The primary workflow is **Ideas**, organized around three modes:

1. **Create** — Capture an idea simply with minimal friction.
2. **Explore** — Deepen and track research across structured pillars, shared knowledge topics, founder criteria, and saved chats.
3. **Read** — View an idea's full research as a single consolidated brief with clear visibility into how thoroughly it has been explored.

## Idea model

### New idea

A new idea begins with:

- A **single-sentence description**.

When an idea enters exploration, its top-level research structure is initialized with the 6 fixed Level 1 pillars in an empty (`Not Started`) state, each displaying its guiding prompt questions.

### Explored idea

Exploring an idea attaches these elements:

1. **Idea Details** — Core defining details attached to the idea itself (key product decisions, who we sell to, diagrams, etc.), separate from the research pillars.
2. **Research Tree & Progress** — A hierarchical exploration tree rooted at the 6 fixed Level 1 pillars, with infinite-depth Level 2+ sub-topics and per-idea completion tracking.
3. **Shared Research Topics (Wiki)** — Reusable `ResearchTopic` subtrees linked from the shared workspace knowledge graph.
4. **CriteriaScore** — Pass/fail results for each item in **Criteria**, the shared global list of what the group learns about itself as founders.
5. **Saved-chat link** — Links to saved conversations (between group members in a forum-like format, or between one member and an AI model).

### Forked idea (revisions & spinoffs)

An existing idea can be forked to explore a revision, pivot, or spinoff:

- **Required change:** Forking requires updating the **single-sentence description** so the new idea clearly states how it differs or improves upon the original.
- **Copied state:** The fork copies the original idea's **Idea Details**, Level 1 pillar notes, local sub-topics, `CriteriaScore`s, and `Saved-chat link`s, along with its `IdeaPlacement`s and `IdeaTopicStatus`es (preserving links to shared `ResearchTopic`s rather than duplicating shared wiki content).
- **Lineage reference:** The fork stores a reference to its parent idea (`forkedFromIdeaId`) so revised ideas can be traced back to earlier explored ideas.

## Research tree & progress tracking

### Level 1 pillars (single-config, locked in UI)

- All Level 1 pillars are defined in a single central configuration registry (`RESEARCH_PILLARS`) containing each pillar's `id`, `order`, `title`, and `guidingPrompts`.
- Users cannot add, rename, or delete Level 1 pillars in the UI.
- When loading an existing idea, its tree is reconciled against `RESEARCH_PILLARS` so any newly configured pillars appear automatically as `Not Started`.
- The 6 core pillars every idea is explored across:
  1. **Problem & User Need** — Who has this problem, how acute/frequent it is, and what workarounds exist today.
  2. **Market & Timing** — Target audience size, market trends, and *why now*.
  3. **Competitors & Alternatives** — Direct competitors, indirect substitutes, and incumbent blind spots.
  4. **Existing Technology & Feasibility** — Enabling tech, build-vs-buy options, technical bottlenecks, and moats.
  5. **Business Model & Distribution** — Value capture, unit economics, and go-to-market channels.
  6. **Risks & Constraints** — Regulatory/legal hurdles, adoption friction, and kill-switch assumptions.

### Level 2+ sub-topics (infinite nesting)

- Users can add custom sub-topics under any Level 1 pillar or any deeper Level 2+ node, with no depth limit.
- Sub-topics can be created locally or linked from existing shared research topics.

### Manual status & recursive progress rollup

Completion is **manual**, and progress rolls up recursively from leaves to the overall idea:

- **Node statuses (leaf nodes):**
  - `Not Started` (`0%`)
  - `In Progress` (`50%`)
  - `Done` (`100%`)
  - `Skipped` (excluded from parent progress calculations)
- **Branch nodes (nodes with children):**
  - Progress equals the average of their non-skipped children's progress (computed bottom-up). If all children are `Skipped`, the branch is treated as `Skipped`.
  - Adding a new unresearched child under a `Done` node converts it into a branch and immediately lowers its progress until the new child is evaluated.
- **Overall idea progress bar:**
  - Rendered as a **segmented bar** (one equal-weighted segment per non-skipped Level 1 pillar) alongside the total percentage, preventing sub-topic proliferation in one pillar from diluting the weight of other pillars.

## Shared concepts & data model

### Shared research topics (Wiki)

The wiki is a shared, graph-based knowledge pool across all ideas, modeled with three primitives so content is shared while progress stays per-idea:

1. **`ResearchTopic` (Canonical Knowledge & Subtree)**
   - Holds `id`, `title`, `content`, and ordered `childTopicIds` (supporting infinite nesting, with cycle prevention on link).
   - Shared across all ideas that link it; editing `content` or adding a child topic updates every linked idea.
2. **`IdeaPlacement` (Tree Attachment)**
   - Attaches a `ResearchTopic` root at a Level 2+ position under an idea's Level 1 pillar (or under another node).
   - Linking a topic automatically links its entire `childTopicIds` subtree underneath it.
   - Removing a linked topic from an idea deletes only the `IdeaPlacement`, leaving the canonical `ResearchTopic` intact for other ideas.
   - Users can **fork to a local copy** if an idea needs to diverge from shared content.
3. **`IdeaTopicStatus` (Per-Idea Progress Overlay)**
   - Keyed by `(ideaId, topicId) -> status` (`Not Started` | `In Progress` | `Done` | `Skipped`).
   - Any newly linked topic—or any new child added to an already-linked shared topic—defaults to `Not Started` for each idea until evaluated in that idea's context.

### Criteria

- One shared, global list representing what the group learns about itself as founders.
- Each explored idea receives a pass/fail result for each criterion, represented by its `CriteriaScore`.

### Saved chats

- Saved chats are linked from explored ideas.
- Supported conversation types: group-member conversations and one-member-to-AI conversations.

## Workflows

### Idea lifecycle

```text
Create idea (single-sentence description)
        │
        ├── Read (Consolidated Brief)
        │     ├── Progress & per-pillar status header
        │     ├── Idea Details (defining decisions, target buyer, diagrams, etc.) — shown first
        │     ├── Nested document compiled from Research Tree (H2/H3/H4+)
        │     └── Filterable to hide Not Started / Skipped sections
        │
        └── Explore (Interactive Workspace)
              ├── Segmented Progress Bar (pillar-weighted)
              ├── Collapsible Research Tree Sidebar (Idea root + 6 fixed pillars + Level 2+ nodes)
              ├── Idea Details Editor (at Idea root: defining decisions, who we sell to, diagrams)
              ├── Node Editor (breadcrumbs, guiding prompts, manual status, shared-topic banner)
              ├── CriteriaScore against shared Criteria
              ├── Link to saved chats
              └── Fork idea (updated single-sentence description + copied state + lineage link)
```

### Explore mode UX

- **Tree sidebar:** Collapsible hierarchy with the Idea root (for editing **Idea Details**), per-node status indicators, and inline `+ Add sub-topic` (*Create new* or *Link existing shared topic*).
- **Node workspace:** Breadcrumb navigation for deep paths, guiding prompts on Level 1 pillars, manual status selector, and a banner when editing a shared `ResearchTopic` (*"Shared topic — edits sync to N ideas"* with a *Fork* option).

### Consolidated Read View UX

- Compiles the idea into a single scrollable brief with a sticky Table of Contents.
- Displays the title, single-sentence description, overall progress, and a per-pillar status strip in the header so readers immediately see validated areas vs. gaps.
- Renders **Idea Details** first (defining decisions, target buyer, diagrams, etc.), followed by the nested Research Tree sections.
- Supports toggling `Not Started` / `Skipped` nodes off for clean reading, and jumping directly from any section to its node in Explore mode.

## Decisions and open questions

### Decided

- Product name: **Startup Research Canvas** (**StarCanvas** / **Canvas**).
- Initial workflow: **Ideas** with **Create**, **Explore**, and **Read** modes.
- New ideas start with a single-sentence description; exploration initializes 6 empty Level 1 pillars with guiding prompts and provides an **Idea Details** section (defining decisions, target buyer, diagrams, etc.) that appears first in the Consolidated Read View.
- Level 1 pillars are fixed in the UI and defined in a single `RESEARCH_PILLARS` configuration.
- Level 2+ sub-topics support infinite nesting, manual completion (`Not Started`, `In Progress`, `Done`, `Skipped`), and pillar-weighted recursive progress rollup.
- Shared research uses `ResearchTopic` subtrees (`IdeaPlacement`) with per-idea status tracking (`IdeaTopicStatus`).
- Ideas can be forked into revisions/spinoffs by requiring a new single-sentence description, copying the original's details/placements/statuses, and storing a `forkedFromIdeaId` lineage reference.

### Open

- AI research workflow for assisting with or populating research nodes and sub-topics.
- How ideas are organized, searched, or filtered.
- Whether an explored idea can return to its simple un-explored state.
- Criteria wording, editing, and pass/fail interaction.
- Saved-chat creation, storage, and linking details.
- Collaboration roles, permissions, and conflict handling on shared topic edits.
- Visual style, layout, and interaction patterns.
