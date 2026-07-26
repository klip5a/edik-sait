# Automatic Deployment Design

## Goal

Publish every successful change to `main` at `https://voiko-x2.ru` without building the application on the 1 GB production server and without losing SQLite data.

## Architecture

- GitHub Actions runs the TypeScript check and builds an `linux/amd64` application image.
- The workflow publishes immutable commit-SHA and `latest` tags to GitHub Container Registry.
- A deployment step connects with a dedicated SSH key and asks Docker Compose to pull and start the commit-SHA image.
- Caddy is the only public service. It listens on ports 80 and 443, provisions TLS automatically, and proxies requests to the application over the private Compose network.
- The application is not exposed directly to the Internet.
- Production secrets live only in `/opt/voiko/.env` on the server with root-only permissions.
- SQLite files live in `/opt/voiko/data`, mounted into the application container, and are never included in an image or replaced during deployment.

## Repository Components

- `Dockerfile`: multi-stage Node 24/pnpm build and a minimal production runtime.
- `.dockerignore`: excludes local dependencies, builds, databases, secrets, and developer artifacts.
- `deploy/compose.yaml`: Caddy and application services, persistent mounts, resource-friendly restart policies, and health checks.
- `deploy/Caddyfile`: HTTPS reverse proxy for `voiko-x2.ru` and `www.voiko-x2.ru`.
- `deploy/deploy.sh`: pulls a requested immutable image tag, starts it, verifies health, and restores the previous tag on failure.
- `.github/workflows/deploy.yml`: push-to-main pipeline with concurrency control and least-privilege package permissions.

## Deployment Flow

1. A commit reaches `main`.
2. GitHub Actions runs `pnpm typecheck`.
3. Actions builds and publishes the image tagged with the commit SHA.
4. Actions connects to the server and invokes `deploy.sh` with that SHA.
5. Compose pulls the image and recreates only the application container.
6. The script waits for the container health check and then verifies the public health endpoint.
7. On failure, the previous image tag is restored and the workflow fails visibly.

Only one deployment runs at a time. A newer push cancels an obsolete in-progress workflow before it reaches production where possible.

## Server State

The server is Ubuntu 24.04 with Docker installed. Ports 80 and 443 are free. Production files are stored under `/opt/voiko`; Caddy state uses Docker named volumes. A small swap file may be enabled because the host has 1 GB RAM, but image compilation remains in GitHub Actions.

## Security

- GitHub Actions uses a dedicated deployment SSH key, not the root password.
- The SSH private key, host, and registry pull token are GitHub Secrets.
- Registry credentials on the server are read-only where supported.
- The application container runs as a non-root user.
- The database directory and environment file are not committed.
- After key-based deployment is verified, the shared root password should be rotated.

## Verification

- Local: Docker image build and TypeScript typecheck. The pre-existing UI unit failures are outside this deployment change.
- Server: Compose config validation, container health status, HTTPS `/api/health`, redirect from HTTP to HTTPS, and database persistence across a redeploy.
- Automation: a harmless commit to `main` produces a successful workflow run and changes the running image tag to that commit SHA.
