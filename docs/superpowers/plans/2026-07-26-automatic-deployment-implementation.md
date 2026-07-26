# Automatic Deployment Implementation Plan

1. Add a multi-stage Node 24 Docker image and exclude secrets and local artifacts.
2. Add a resource-limited Compose stack with persistent SQLite storage and Caddy HTTPS.
3. Add a deployment script with immutable image tags, health verification, and rollback.
4. Add a push-to-`main` GitHub Actions workflow that tests, builds in GitHub, publishes to GHCR, and deploys over SSH.
5. Validate the image, Compose model, shell script, and minimal unit suite locally.
6. Prepare `/opt/voiko`, production environment, persistent data permissions, and a dedicated SSH deployment key on the server.
7. Configure repository secrets, push the deployment commit, observe the workflow, and verify HTTPS plus a second automatic redeploy.

