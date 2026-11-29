
# Containers (for developers)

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
