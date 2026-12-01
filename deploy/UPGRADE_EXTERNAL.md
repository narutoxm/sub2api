# Shared-server Sub2API upgrades

This installation serves `https://xumin.fun/sub2api/` using an existing Nginx,
PostgreSQL and Redis deployment. `docker-compose.external.yml` defines only the
Sub2API application and uses the existing `claude-code-hub_default` network.
The data directory stays at `/home/ubuntu/github/sub2api/deploy/data`.

## Build

Use the upstream release tag as the source, retain the frontend subpath patches,
and build with `.github/workflows/server-ghcr.yml` in GitHub Actions. Do not
replace this image with an upstream image built for the root URL.

For v0.2.26 the build branch is `upgrade/v0.2.26`, the image is
`ghcr.io/narutoxm/sub2api-server:sub2api-v0.2.26-amd64`, and `VITE_BASE` must be
`/sub2api/`. The workflow runs API URL regression tests before building the
frontend and backend. Confirm that the published image revision matches the
deployment commit before switching the application.

## Before switching

Save the current image digest, container IDs and start times, deployment `.env`,
compose file and application configuration counts. Take a custom-format
`pg_dump` of the `sub2api` database only, verify its SHA256, and verify that
`pg_restore --list` can read it. Keep the previous application image locally.
Review new migrations and compare checksums with the migration runner's
normalization and compatibility rules.

v0.2.26 adds database tables, columns and indexes during application startup.
Migration 246 enables image generation for Gemini/Antigravity groups. Save those
existing switches before upgrading and restore any intentionally disabled switch
through the admin API after startup. Do not change account credentials or other
group settings during this step.

## Switch the application

Run from `/home/ubuntu/github/sub2api`. Set `SUB2API_IMAGE` in `deploy/.env` to
the verified release image, then run:

```bash
docker compose -f deploy/docker-compose.external.yml --env-file deploy/.env pull sub2api
docker compose -f deploy/docker-compose.external.yml --env-file deploy/.env up -d --no-deps --pull never sub2api
```

Do not run `down`, recreate shared services, clear Redis, or remove volumes.
Keep PostgreSQL, Redis, Nginx configuration, service containers and mount paths
unchanged.

## Verify

Check application health and the reported version. Through the public origin,
verify JSON from `/sub2api/setup/status` and
`/sub2api/api/v1/settings/public`, verify frontend assets, and load the login
page in a browser while checking that API requests keep the `/sub2api/` prefix.
Check authenticated admin reads, application counts and original group switches.
Compare shared-service IDs and start times with the saved values.

If the new application fails validation, restore the previous `SUB2API_IMAGE`
and recreate only `sub2api`. Assess migration compatibility before rolling back;
restoring a database backup discards later writes and is a separate operation.
