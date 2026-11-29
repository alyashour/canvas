# Canvas — Views & Layout Specification

> **Design Direction:** Content-first freeform notebook—zero top header bar, defined charcoal ink strokes (`#1B241E`) on warm linen (`#F6F5F0`), serif display headlines (`Georgia`), and Forest Emerald accents (`#1F6E58`).

---

## Visual Style & Tokens (Forest Pine & Warm Linen)

| Token | Value / Style | Usage |
| :--- | :--- | :--- |
| **Primary Surface** | `#F6F5F0` (Warm Linen) | Home, Read, Criteria, Dialogs |
| **Subtle Sidebar** | `#EFEFE9` | Explore left tree background |
| **Defined Ink Stroke** | `1px–1.2px solid #1B241E` | Floating corner pills, active items, dialogs |
| **Hairline Divider** | `1px solid #DFE2DC` | Quiet secondary rules & progress bar track |
| **Primary Accent** | `#1F6E58` (Forest Emerald) | `+ New Idea` / `+ Add Criterion`, `Done` / `Pass`, progress bar |
| **Active Tint** | `#E3F0EC` | Active sidebar item, `New!` badge, selected tree node |
| **Text Hierarchy** | `#1B241E` (Pine Charcoal), `#5E6B62` (Slate), `#829086` (Muted) | Serif headlines (`Georgia`) + sans metadata (`Inter`) |

---

## Floating Bottom-Corner Navigation (Zero Top Bar)

To put maximum emphasis on the content rather than the product name or header:
- **Bottom-Left Floating Pill:** Holds the **`Canvas`** anchor (back to Home), contextual view links (`Criteria` on Home, `Read · Fork` on Explore, `Edit · Hide unfinished` on Read, `Ideas` on Criteria), and the clickable **Account Profile** (`Alya ▾` for account info & sign-out via `/cdn-cgi/access/logout`).
- **Bottom-Right Floating Pill:** Holds the primary creation action where relevant (**`+ New Idea`** on Home, **`+ Add Criterion`** on Criteria).
- **Version Tag:** Subtle `v0.1.0` footer tag displayed quietly on every page.

*(Note: A dedicated **Wiki** view is sidelined for this iteration and may be reintroduced later as a "see all pages" screen. Authentication is handled at the edge by **Cloudflare Access** before any app view loads, so there is no in-app login screen.)*

---

## View 1: Home

![Home Layout Mockup](mockups/home.svg)

### Why it exists
Capturing and revisiting ideas should feel like opening straight to your notebook pages—no top header bar, just the **`Ideas`** heading, pinned favorites, and effortless scanning.

### What it is for
- Capturing a new one-sentence idea via the floating bottom-right **`+ New Idea`** pill.
- Pinning favorite ideas (`Pinned`) so they stay easy to find.
- Filtering ideas via the left Editorial Spine (`All Ideas`, `Pinned`, `Exploring`, `New`) or jumping to `Criteria` via the bottom-left pill.
- Opening any idea into **Read** or **Explore**.

### Exact Contents
1. **Slim Left Filter Spine:**
   - Compact `156px` vertical spine track with Forest Emerald active indicator and live counts (`All Ideas`, `Pinned`, `Exploring`, `New`).
2. **`Ideas` Notebook Column (Starts at top):**
   - **`Ideas` Header.**
   - **Headline-first rows with subtle left-to-right fade:** Single-sentence description in `22px` serif, flush-left.
   - **Pin indicator:** `Pinned` label on pinned ideas.
   - **Quiet metadata line:** `New!` badge (for newly captured ideas) or last updated timestamp, plus **`pass/all`** criteria summary (e.g., `4/6 passed`).
   - **Active User Icons:** Small circular monogram avatars on the right showing who has been active recently.
   - **Subtle Research Progress Bar:** Thin gradient Forest Emerald bar doubling as the row divider.
3. **Floating Bottom Corners:**
   - Bottom-left: Prominent `Canvas | Criteria | Alya ▾` navigator pill (`54px` tall).
   - Bottom-right: `+ New Idea` pill (`54px` tall).

---

## View 2: Explore

![Explore Layout Mockup](mockups/explore.svg)

### Why it exists
Deepening an idea across 6 pillars and sub-topics needs focus. A full-height slim left tree keeps your place while a spacious, distraction-free right pane shows **only what you need right now**.

### What it is for
- Navigating **Idea Details**, the 6 fixed Level 1 pillars, infinite Level 2+ sub-topics, and **Founder Criteria**.
- Writing research notes and updating node status (`Not Started`, `In Progress`, `Done`, `Skipped`).
- Forking an idea into a revision or spinoff.

### Exact Contents
1. **Slimmed-Down Left Tree (Full height, no emojis):**
   - `Idea Details`
   - 6 fixed Level 1 pillars (`1. Problem & User Need` through `6. Risks & Constraints`) with quiet `%` completion.
   - Infinite Level 2+ sub-topics + inline `+ Add sub-topic`.
   - `Founder Criteria` at the bottom (with `pass/all` count, e.g., `4/6`).
2. **Spacious Right Editor Canvas (Starts at top):**
   - **Research Node:** Quiet breadcrumb path, serif node title, inline text-only status selector (`Not Started` | `In Progress` | `Done` | `Skipped`), and a clean writing area.
   - **Idea Details:** Target buyer, key product decisions, diagrams, and core notes.
   - **Founder Criteria:** Simple list of criteria with `Pass` / `Unsure` / `Fail` selection.
3. **Floating Bottom-Left Pill:** `Canvas | Read · Fork | Alya ▾`.

---

## View 3: Read

![Read Layout Mockup](mockups/read.svg)

### Why it exists
Reviewing an idea end-to-end should read like a clean, uninterrupted notebook entry—pure typography and whitespace on warm linen with zero top chrome.

### What it is for
- Reading the complete idea brief from top to bottom.
- Hiding unfinished (`Not Started` / `Skipped`) sections for a clean read, or jumping to `Edit` in Explore.

### Exact Contents
1. **Plain Sticky Outline (Left):** Plain text links for `Idea Details`, the 6 pillars, nested sub-topics, and `Founder Criteria`.
2. **Centered Reading Column (Starts at top):**
   - **Header:** Single-sentence description, `Forked from: ...` (if applicable), and `% complete`.
   - **Idea Details** (shown first).
   - **Research Tree** (H2 pillars → H3+ sub-topics with subtle text status).
   - **Founder Criteria** summary at the bottom.
3. **Floating Bottom-Left Pill:** `Canvas | Edit · Hide unfinished | Alya ▾`.

---

## View 4: Criteria

![Criteria Layout Mockup](mockups/criteria.svg)

### Why it exists
Maintains the group's shared global list of criteria evaluated across explored ideas.

### What it is for
- Adding, editing, and reordering global criteria.

### Exact Contents
1. **Criteria List (Starts at top):** `Criteria` heading and clean list with a reorder drag handle (`⋮⋮`) and inline `Edit` per row.
2. **Floating Bottom Corners:**
   - Bottom-left: `Canvas | Ideas | Alya ▾` pill.
   - Bottom-right: `+ Add Criterion` pill.

---

## Dialogs

![Dialogs Layout Mockup](mockups/dialogs.svg)

- **Fork Idea** (triggered from `Explore`): Displays `Forking from` parent idea, requires a new **single-sentence description**, and copies `Idea Details`, pillar notes, local sub-topics, and `CriteriaScore`s.
