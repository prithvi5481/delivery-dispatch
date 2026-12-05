# Delivery Dispatch

A food delivery backend built to practise system design, low-level design and CI/CD. See [PLAN.md](PLAN.md) for the roadmap and [docs/adr](docs/adr) for design decisions.

**Status:** Milestone 0 (foundation). The app starts, connects to PostgreSQL and reports its health. There are no business features yet.

## Requirements

- Docker Desktop (with Docker Compose)
- Node.js 26 and Git, only if you want to run checks outside Docker or use editor features

## Run it

```powershell
docker compose up --build
```

| What                                   | Where                                                  |
| -------------------------------------- | ------------------------------------------------------ |
| Liveness (is the process running?)     | http://localhost:3000/health/live                      |
| Readiness (is the database reachable?) | http://localhost:3000/health/ready                     |
| PostgreSQL from your computer          | `localhost:5433`, user `delivery`, database `delivery` |

Editing a file under `src` restarts the app automatically. Settings come from environment variables; see [.env.example](.env.example) for the optional overrides.

After changing `package.json`, rebuild and renew the packages stored inside Docker:

```powershell
docker compose up --build --renew-anon-volumes
```

Stop everything (keeps the data) or stop and delete the database data:

```powershell
docker compose down
```

```powershell
docker compose down --volumes
```

## Checks

Run these on your computer after `npm ci`. CI runs the same checks on every pull request.

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run format:check` | Verifies formatting (`npm run format` fixes it) |
| `npm run lint`         | ESLint                                          |
| `npm run typecheck`    | TypeScript, without producing files             |
| `npm test`             | Unit tests                                      |
| `npm run test:e2e`     | HTTP tests (no database needed yet)             |
| `npm run build`        | Compiles to `dist/`                             |

## Layout

```
src/
  main.ts            starts the app
  app.module.ts      connects the modules
  config/            reads and validates settings
  database/          PostgreSQL connection, schema, migrations
  health/            health endpoints
test/                HTTP tests
docs/adr/            design decisions
compose.yaml         services shared by every environment
compose.override.yaml  local development settings
```
