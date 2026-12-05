# ADR 0001: Milestone 0 Foundation

Status: accepted (2026-12-06)

## Goal

`docker compose up` starts the app and PostgreSQL, a health check passes, and every pull request runs lint, type check and unit tests on GitHub.

No business features are built in this milestone.

## Prerequisites

Checked on your computer: Docker Desktop and Docker Compose are installed and running.

| Needed                                      | Status        | Why                                                                                                     |
| ------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| Git                                         | Not installed | Version control; required for GitHub and CI                                                             |
| GitHub account and a **private** repository | Unknown       | Hosts the code and runs CI                                                                              |
| Node.js (current LTS)                       | Not installed | Optional for running, but lets your editor understand the code and lets you run commands without Docker |
| A permanent folder for the project          | Not chosen    | The current folder is temporary                                                                         |

## Decisions

### 1. Repository layout

```
delivery-dispatch/
├── src/
│   ├── main.ts               # starts the app
│   ├── app.module.ts         # connects the modules
│   ├── config/               # reads and validates settings
│   ├── database/             # Drizzle connection, schema, migrations
│   ├── health/               # health endpoints
│   └── modules/              # business modules, from Milestone 1
├── test/                     # end-to-end tests
├── docs/adr/                 # design notes like this one
├── Dockerfile
├── compose.yaml              # shared services
├── compose.override.yaml     # local development settings
├── .env.example              # settings template, committed
├── .github/workflows/ci.yml
└── PLAN.md
```

One repository and one app. Each business module goes in its own folder under `src/modules`, which keeps the boundaries from PLAN.md visible.

### 2. Runtime and package manager

- **Node.js:** current LTS, pinned to an exact version in the Dockerfile and CI.
- **npm:** comes with Node, so there is one tool fewer. pnpm is faster but not needed at this size.

### 3. Local development in Docker

| Service   | Image                        | Notes                                                     |
| --------- | ---------------------------- | --------------------------------------------------------- |
| `db`      | PostgreSQL 18                | Named volume for data; health check with `pg_isready`     |
| `migrate` | App image                    | Runs database migrations once, then exits                 |
| `app`     | App image, development stage | Source mounted from your folder; restarts on file changes |

Start order: `db` becomes healthy, then `migrate` finishes successfully, then `app` starts. Compose enforces this with `depends_on` conditions.

Two Windows-specific choices:

- **File watching uses polling.** Change events from Windows folders often don't reach Linux containers, so hot reload checks for changes on a timer instead. This costs some CPU.
- **`node_modules` lives in a Docker volume.** Some packages contain compiled code; Linux builds must not mix with Windows builds.

**Alternative:** run Node directly on Windows and only PostgreSQL in Docker. It's faster to start, but differs from CI and deployment, which run in Linux containers.

### 4. Configuration

- Settings come from environment variables, loaded from `.env` locally.
- `.env` is never committed. `.env.example` lists every setting with safe sample values.
- Settings are checked with **Zod** at startup. A missing or invalid value stops the app immediately with a clear message, instead of failing later.

Settings in Milestone 0: `NODE_ENV`, `PORT`, `DATABASE_URL`.

### 5. Database access

- **Drizzle** with the `pg` driver. Schemas are written in TypeScript; queries read like SQL.
- **drizzle-kit** generates SQL migration files, which are committed and reviewed like code.
- Migrations run as their own step, not when the app starts. With several app copies, each would otherwise try to migrate at once, and a failed migration would stop the app in a confusing way.

Milestone 0 has no tables. It sets up the connection and the migration command.

### 6. Health checks

| Endpoint            | Answers                 | Checks                        |
| ------------------- | ----------------------- | ----------------------------- |
| `GET /health/live`  | Is the process running? | Nothing else                  |
| `GET /health/ready` | Can it serve requests?  | Runs `SELECT 1` on PostgreSQL |

Both are written by hand, about 30 lines, so you can see exactly what they do. `@nestjs/terminus` can replace them later.

They are separate because a database outage should make the app **not ready** (stop sending it traffic) without making it **not live** (restart it). Restarting doesn't fix a database outage.

### 7. Code quality

- **ESLint** and **Prettier** with NestJS defaults.
- TypeScript **strict mode**.
- **Vitest** unit tests for configuration validation and the health endpoints. (Changed from Jest while building; see "Changes made while building".)

### 8. CI pipeline

`.github/workflows/ci.yml` runs on every pull request and every push to `main`:

1. Check out the code.
2. Install Node and restore the npm cache.
3. `npm ci` (clean, exact install from the lock file).
4. Lint.
5. Type check.
6. Unit tests.
7. `docker compose config`, which catches mistakes in the Compose files.

Database tests in CI come in Milestone 1.

### 9. Git workflow

- `main` always works.
- Each change goes on a branch and is merged through a pull request, so CI runs before merging, even though you are working alone.

## Changes made while building

These differ from the text above and were found by running the code.

1. **Vitest instead of Jest.** NestJS 12 is an ES module package and its own starter uses Vitest. Jest's ES module support is still experimental and awkward with decorators. The project is therefore an ES module project too: `"type": "module"`, and relative imports end in `.js`.
2. **`procps` in the development image.** `nest start --watch` stops the old process on every change with a helper that needs the `ps` command. The slim Node image has none, so the old process kept running and every reload failed with `EADDRINUSE` (port already in use). Installing `procps` fixed it.
3. **Health check timeout.** The `pg` types have no per-query timeout, so the readiness check races the query against a 2-second timer. A pool-wide timeout would have limited every future query.
4. **Idle connection errors.** The connection pool has an `error` handler. Without it, stopping the database crashed the app.
5. **Anonymous volume for `node_modules`.** After changing `package.json`, run `docker compose up --build --renew-anon-volumes`.

## Not in this milestone

Production Dockerfile stages and image publishing (Milestone 2), deployment (Milestone 3), Redis (Milestone 5), structured logging.

## How to check it works

1. `docker compose up` shows `db` healthy, `migrate` exited with code 0 and `app` listening.
2. `http://localhost:3000/health/live` returns `200`.
3. `http://localhost:3000/health/ready` returns `200`; after `docker compose stop db`, it returns `503` while `/health/live` still returns `200`.
4. Editing a file restarts the app automatically.
5. A pull request on GitHub shows a passing CI run.

## Review questions

Answer these after the walkthrough:

1. Why are liveness and readiness separate endpoints?
2. Why do migrations run as their own Compose service instead of when the app starts?
3. What would go wrong if `node_modules` came from your Windows folder?
4. Why does CI use `npm ci` rather than `npm install`?
5. What does validating settings at startup protect against?
