# Deployment Guide

This guide explains how to deploy **Startup Research Canvas** on a server using the pre-built Docker container image packaged with this repository.

## Architecture Overview

Canvas runs as a Next.js standalone server backed by a SQLite database (`better-sqlite3` in WAL mode). In production, it is designed to sit behind **Cloudflare Tunnel** (`cloudflared`) and **Cloudflare Access**:

- **`canvas`** — Serves the web app and API on port `3000` inside an internal Docker bridge network (`canvas_internal`) and stores all data in `/data/canvas.db`.
- **`cloudflared`** — Establishes an outbound-only tunnel to Cloudflare, routing traffic to `http://canvas:3000` without exposing port `3000` to the public internet.
- **Authentication** — In production (`NODE_ENV=production`), Canvas requires a valid `cf-access-jwt-assertion` header from Cloudflare Access (`CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD`) and checks that the user's email exists in the `users` table with `is_active = 1`.

## Prerequisites

- A Linux server with **Docker** and **Docker Compose** (`docker compose` v2+) installed.
- A **Cloudflare** account with Zero Trust (Cloudflare Tunnel + Cloudflare Access) configured for your domain, pointing the tunnel's public hostname to `http://canvas:3000`.
- The packaged container image from the repository's **Packages** page (GitHub Container Registry):
  ```text
  ghcr.io/alyashour/canvas:latest
  ```
  *(If the package is private, authenticate first with `docker login ghcr.io` using a Personal Access Token with `read:packages` scope.)*

---

## 1. Prepare Persistent Storage on the Host

Because containers are ephemeral, you **must** store the SQLite database outside the container on your server's filesystem so your data is not lost when a container stops, is removed, or is upgraded.

Create a directory for your deployment configuration and persistent database storage (for example, `~/canvas/data`):

```bash
mkdir -p ~/canvas/data
cd ~/canvas
```

The `canvas` container runs as a non-root user (`nextjs`, UID `1001`, GID `1001`). Ensure the host data directory is writable by UID `1001`:

```bash
sudo chown -R 1001:1001 ./data
```

---

## 2. Pull the Packaged Container Image

Pull the latest image (or a specific version tag, such as `:v0.1.0`) from the repository's container registry:

```bash
docker pull ghcr.io/alyashour/canvas:latest
```

---

## 3. Configure Environment Variables

Create a `.env` file in `~/canvas/.env` based on [`.env.example`](../.env.example):

```env
# Production (Cloudflare Access)
CF_ACCESS_TEAM_DOMAIN=your-team.cloudflareaccess.com
CF_ACCESS_AUD=your-application-audience-tag
CLOUDFLARE_TUNNEL_TOKEN=your-tunnel-token
```

> **Note:** Do not set `DEV_USER_EMAIL` in production. In Docker, `NODE_ENV` is set to `production`, so Canvas always enforces Cloudflare Access JWT verification.

---

## 4. Download `docker-compose.yml`

Use the [`docker-compose.yml`](../docker-compose.yml) from the repository, which is already configured to pull `ghcr.io/alyashour/canvas:latest`, mount `./data:/data` so your SQLite database (`canvas.db`) persists on the host, and run `cloudflared`:

```bash
curl -fsSLO https://raw.githubusercontent.com/alyashour/canvas/main/docker-compose.yml
```

*(If you prefer to store the database in another host directory such as `/var/lib/canvas/data`, update the `./data:/data` line under `volumes:` in `docker-compose.yml`.)*

> **Optional — Direct Reverse Proxy (without Cloudflare Tunnel):**
> If you terminate TLS and inject `cf-access-jwt-assertion` via another reverse proxy on the same host (instead of `cloudflared`), remove the `cloudflared` service from `docker-compose.yml` and bind port `3000` to localhost only:
> ```yaml
>     ports:
>       - "127.0.0.1:3000:3000"
> ```

---

## 5. Start the Stack

Start the services in detached mode:

```bash
docker compose up -d
```

Verify that both containers are running and check the logs:

```bash
docker compose ps
docker compose logs -f canvas
```

On first boot, Canvas automatically initializes `/data/canvas.db` with the required tables and indexes.

---

## 6. Add Authorized Users

Cloudflare Access verifies *who* is connecting, and Canvas's `users` table controls *who is authorized* inside the app. Add your team members to `./data/canvas.db` using `sqlite3` inside the running container:

```bash
docker compose exec canvas sqlite3 /data/canvas.db \
  "INSERT OR IGNORE INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
   VALUES ('user-1', 'user@example.com', 'Jane Doe', 'JD', '#1F6E58', 1, $(date +%s000));"
```

Repeat for each team member (using a unique `id`, their Cloudflare Access `email`, display `name`, two-letter `avatar_initials`, and hex `avatar_color`).

---

## 7. Set Up Automated Backups

The repository includes [`scripts/backup.sh`](../scripts/backup.sh), which uses `sqlite3`'s online `.backup` command (safe for WAL-mode databases while the app is running) and retains the 5 most recent snapshots.

Copy `scripts/backup.sh` to your server (for example, `~/canvas/backup.sh`), make it executable, and schedule it via `crontab -e`:

```bash
chmod +x ~/canvas/backup.sh
```

Example weekly cron job (Sundays at 03:00):

```cron
0 3 * * 0 /home/youruser/canvas/backup.sh /home/youruser/canvas/data/canvas.db /home/youruser/canvas/backups
```

---

## Local Docker Build Testing (Development)

If you want to build and test the Docker image locally from source before pushing:

```bash
docker build -t ghcr.io/alyashour/canvas:latest .
```

Then run the standalone container directly on port `3000` (without `cloudflared`):

```bash
docker run --rm -p 3000:3000 -v ./data:/data \
  -e CF_ACCESS_TEAM_DOMAIN=your-team.cloudflareaccess.com \
  -e CF_ACCESS_AUD=your-application-audience-tag \
  ghcr.io/alyashour/canvas:latest
```

Or run `docker compose up -d` from the repo root to test the full stack against your locally built image.
