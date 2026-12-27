# Shared-server Sub2API upgrades

This installation serves `https://xumin.fun/sub2api/` using an existing Nginx,
PostgreSQL and Redis deployment. `docker-compose.external.yml` defines only the
Sub2API application and uses the existing `claude-code-hub_default` network.
The data directory stays at `/home/ubuntu/github/sub2api/deploy/data`.

## Build

Use the upstream release tag as the source, retain the frontend subpath patches,
and build with `.github/workflows/server-ghcr.yml` in GitHub Actions. Do not
replace this image with an upstream image built for the root URL.

For v0.2.33 the build branch is `upgrade/v0.2.33`, the image is
`ghcr.io/narutoxm/sub2api-server:sub2api-v0.2.33-amd64`, and `VITE_BASE` must be
`/sub2api/`. The workflow runs API URL regression tests before building the
frontend and backend. Confirm that the published image revision matches the
deployment commit before switching the application.

## Before switching

Save the current image digest, container IDs and start times, deployment `.env`,
compose file and application configuration counts. Take a custom-format
`pg_dump` of the `sub2api` database only in `/home/ubuntu/backups/sub2api`, verify
its SHA256, and verify that `pg_restore --list` and a complete archive read can
read it. Retain the latest two `sub2api_*.dump` files and their checksum files;
prune older dumps only after verifying the new backup. Leave unrelated exports
in the directory intact. Keep the previous application image locally.
Review new migrations and compare checksums with the migration runner's
normalization and compatibility rules.

The v0.2.26 to v0.2.33 upgrade applies three pending migrations: 243 adds
`ollama_cloud` to channel monitor provider constraints, 253 adds nullable
`groups.image_price_8k`, and 254 allows 8K image usage in the billing constraint.
These migrations alter Sub2API's schema and do not delete business data. Rehearse
against a restored backup in an isolated PostgreSQL/Redis environment with no
external network access before switching production. Never start a rehearsal
worker against the production database or Redis.

Retain existing risk-control settings. v0.2.33 counts additional OpenAI safety
refusals when risk control is enabled. Alpha search defaults to three concurrent
requests per user with a 15-second queue wait; zero disables the concurrency
limit. Preserve any explicitly configured policy rather than resetting it.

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
