# Dev Guide

## Local Development

1. Copy the example environment file:

   ```bash
   cp .env.example .env.local
   ```

   In development (`NODE_ENV=development`), `DEV_USER_EMAIL` bypasses Cloudflare Access JWT verification.

2. Install dependencies and seed the database:

   ```bash
   npm install
   npm run db:seed
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build for production |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |
| `npm run db:seed` | Seed the local SQLite database |


## Local Docker Build Testing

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
