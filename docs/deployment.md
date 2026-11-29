# Deployment Guide

This guide explains how to deploy **Startup Research Canvas** on a server using the pre-built Docker container image packaged with this repository behind **Caddy** with **Google** and **GitHub OAuth**.

## Architecture Overview

Canvas runs as a Next.js standalone server backed by a SQLite database (`better-sqlite3` in WAL mode):

- **`canvas`** — Serves the web app and API on `127.0.0.1:3000` and stores all data in `/data/canvas.db`.
- **Reverse Proxy (Caddy)** — Terminates TLS on your server and proxies traffic to `127.0.0.1:3000`.
- **Authentication** — In production (`NODE_ENV=production`), Canvas signs in users via **Google OAuth** and/or **GitHub OAuth**, issues a signed HTTP-only `canvas_session` cookie (`AUTH_SECRET`), and checks that the verified email exists in the `users` table with `is_active = 1`.

## Prerequisites

- A Linux server with **Docker**, **Docker Compose** (`docker compose` v2+), and **Caddy** installed.
- OAuth credentials for Google and/or GitHub:
  - **Google OAuth**: Create an OAuth 2.0 Client ID (Web application) in Google Cloud Console with authorized redirect URI:
    `https://your-domain.example/api/auth/callback/google`
  - **GitHub OAuth**: Create an OAuth App in GitHub Developer Settings with authorization callback URL:
    `https://your-domain.example/api/auth/callback/github`
- The packaged container image from GitHub Container Registry:
  ```text
  ghcr.io/alyashour/canvas:latest
  ```

---

## 1. Prepare Persistent Storage on the Host

Because containers are ephemeral, you **must** store the SQLite database outside the container on your server's filesystem so your data is not lost when a container stops, is removed, or is upgraded.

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

```bash
docker pull ghcr.io/alyashour/canvas:latest
```

---

## 3. Configure Environment Variables

Create `~/canvas/.env` based on [`.env.example`](../.env.example):

```env
AUTH_SECRET=replace-with-output-of-openssl-rand-base64-32
APP_URL=https://your-domain.example

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
```

> **Note:** Do not set `DEV_USER_EMAIL` in production. In Docker, `NODE_ENV` is set to `production`, so Canvas always enforces signed session cookies.

---

## 4. Configure Caddy

Add a site block to your `Caddyfile`:

```caddyfile
your-domain.example {
    reverse_proxy 127.0.0.1:3000
}
```

Reload Caddy after updating the `Caddyfile`.

---

## 5. Download `docker-compose.yml` and Start the Stack

```bash
curl -fsSLO https://raw.githubusercontent.com/alyashour/canvas/main/docker-compose.yml
docker compose up -d
```

Verify that the container is running and check the logs:

```bash
docker compose ps
docker compose logs -f canvas
```

On first boot, Canvas automatically initializes `/data/canvas.db` with the required tables and indexes.

---

## 6. Add Authorized Users

Google and GitHub OAuth verify *who* is signing in, and Canvas's `users` table controls *who is authorized* inside the app. Add your team members to `./data/canvas.db` using `sqlite3` inside the running container:

```bash
docker compose exec canvas sqlite3 /data/canvas.db \
  "INSERT OR IGNORE INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
   VALUES ('user-1', 'user@example.com', 'Jane Doe', 'JD', '#1F6E58', 1, $(date +%s000));"
```

Repeat for each team member (using a unique `id`, their Google/GitHub `email`, display `name`, two-letter `avatar_initials`, and hex `avatar_color`).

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
