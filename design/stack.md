# Canvas — Application Stack & Deployment

> **Architecture:** Single-container **Next.js (App Router)** + in-process **SQLite** deployed via **Docker Compose** on a VPS behind **Cloudflare Tunnel (`cloudflared`)** and **Cloudflare Access**.

---

## 1. Core Stack

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Framework & Language** | **Next.js (App Router) + TypeScript** | Single process serving UI and API routes; Server Components/Route Handlers query SQLite in-process and compute recursive progress rollups on read. |
| **Database** | **SQLite (`better-sqlite3` + Drizzle ORM)** | Matches [data-domain.md](data-domain.md) (`PRAGMA foreign_keys = ON`, WAL mode). Drizzle provides typed CRUD while allowing raw recursive CTEs for `topic_edges` cycle detection and progress rollups. |
| **Rich Text & Annotations** | **Tiptap (ProseMirror)** | Page-native editing on Warm Linen (`#F6F5F0`) with no boxed editor card; ProseMirror's integer-indexed document model maps directly to `annotations` (`anchor_from`, `anchor_to`, `quote`) and custom ink-underline marks, plus diagram blocks for **Idea Details**. |
| **Styling & Typography** | **Tailwind CSS + CSS Variables** | Port the Editorial Vector tokens from [splashboard.html](splashboard.html) (`#F6F5F0`, `#1B241E`, `#1F6E58`, `1.2px` ink borders) into `globals.css`. Fonts (`Newsreader`, `Inter`, `JetBrains Mono`) loaded via `next/font/google`. |
| **Auth Verification** | **`jose`** | Verifies `Cf-Access-Jwt-Assertion` JWT signature and audience against Cloudflare Access JWKS on every route and API request, resolving `email` against `users` (`is_active = 1`) and failing closed (`401`/`403`). |
| **Drag & Drop** | **`@dnd-kit/core` + `@dnd-kit/sortable`** | Reordering `Criteria` rows (`⋮⋮`) and `TopicEdge` / `IdeaPlacement` items using fractional `REAL` `sort_order`. |
| **Icons & Validation** | **`lucide-react` + `zod`** | Thin-stroke vector icons (`1.5px`) aligned with the Editorial Vector aesthetic; `zod` schemas for autosave and mutation payloads. |

---

## 2. Docker Deployment (VPS)

The app runs as a Docker Compose stack on a single VPS with **no public HTTP/HTTPS ports exposed**:

* **`canvas` service:**
  * Multi-stage `Dockerfile` using Next.js `output: "standalone"` (native build tools in the builder stage for `better-sqlite3`; minimal Node runtime in the final stage).
  * Mounts a persistent host directory (`./data:/data`) for `/data/canvas.db` (alongside `-wal` and `-shm` files).
  * Listens only on the internal Docker network (or `127.0.0.1:3000:3000` if `cloudflared` runs on the host).
* **`cloudflared` service (sidecar):**
  * Runs on the same internal Docker network and forwards Cloudflare Tunnel traffic to `http://canvas:3000`.
  * Enforces the **Cloudflare Access** policy at the edge before requests reach the container.

---

## 3. Backups (Weekly, Max 5)

SQLite backups run **once per week** (e.g., Sunday `03:00`) against the mounted `./data/canvas.db` into `./backups/`:

1. **Online Snapshot:** Uses SQLite's `.backup` command (`sqlite3 /data/canvas.db ".backup '/backups/canvas-YYYYMMDD.db'"`), which produces a consistent snapshot without stopping the app while WAL mode is active.
2. **Retention Cap (5):** Immediately prunes older snapshots so at most the **5 most recent weekly backups** are kept on disk (`ls -1t /backups/canvas-*.db | tail -n +6 | xargs -r rm -f`).
