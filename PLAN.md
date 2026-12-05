# Food Delivery Dispatch: Project Plan

Status: draft for review

## 1. Goals

1. Learn system design and low-level design through working code.
2. Learn CI/CD with Docker Compose.
3. Prove correctness and performance with tests and measurements.

The project has two phases:

- **Core (Milestones 0–4):** the simplest app that works from order to delivery, so you understand every part of the flow. It assumes things go right: no timers, no real payments, no load.
- **Advanced (Milestones 5–10):** add the failure cases one at a time. Each starts by showing what breaks in the simple version, then fixes it.

AI writes the code, so each milestone also teaches:

- **Design note:** a short decision record you approve before coding.
- **Walkthrough:** how a request moves through the new code.
- **Review questions:** you explain the design in your own words before moving on.
- **Failure demo (advanced phase):** a test shows the bug first, then the fix.

## 2. Scope

**Included:** one city, one order per driver, one restaurant per order, a minimal map page and a driver simulator.

**Not included:** real payments, reviews, coupons, search ranking, mobile apps, Kubernetes and microservices.

## 3. Rules

### Decided

- A customer can cancel only until the restaurant accepts.
- Each delivery is offered to **one driver at a time**.

### Core phase

- Orders have a fixed delivery fee and no payment step.
- The nearest online, free driver gets the offer. If they reject it, the next nearest is tried, and nobody gets the same delivery twice.
- Offers do not expire. If no driver is free, the delivery waits and is retried when a driver comes online.
- The delivery search starts when the restaurant accepts.

### Added in the advanced phase

| Rule                                                                           | Milestone      |
| ------------------------------------------------------------------------------ | -------------- |
| Offers expire after 20 seconds                                                 | 5              |
| Restaurant has 5 minutes to respond, or the order is cancelled                 | 5              |
| No driver in 10 minutes: the system cancels and refunds                        | 5, refund in 6 |
| Payment held at order, taken on acceptance, released on cancel or rejection    | 6              |
| `ACCEPTING` state blocks cancellation while payment is taken                   | 6              |
| Driver going offline with a pending offer has it withdrawn                     | 8              |
| Driver dropping before pickup triggers a new search; 3 drops cancels the order | 8              |
| Silent assigned driver: flag only, or reassign (open)                          | 8              |

## 4. Architecture

### Core

One NestJS app, one PostgreSQL database, everything in Docker Compose.

```mermaid
flowchart LR
    C[Customer, restaurant, driver, simulator] -->|REST / WebSocket| A[NestJS app]
    A --> P[(PostgreSQL)]
```

| Module   | Owns                       |
| -------- | -------------------------- |
| Auth     | Seeded users, login, roles |
| Catalog  | Restaurants and menus      |
| Ordering | Orders and their states    |
| Drivers  | Online status and location |
| Dispatch | Deliveries and offers      |
| Tracking | WebSocket updates          |

Boundary rule: a module is used only through its exported services, never by reading another module's tables. Domain logic stays separate from NestJS and the database library, which keeps the later changes small.

Driver locations are stored in PostgreSQL, and the nearest driver is found with a distance query. This is easy to read and enough for a few drivers.

### Added later

| Addition                         | Why                                            | Milestone |
| -------------------------------- | ---------------------------------------------- | --------- |
| Worker process                   | Timers must keep running outside requests      | 5         |
| Redis and BullMQ                 | Delayed jobs for timeouts                      | 5         |
| Payments module                  | Hold, capture and refund                       | 6         |
| Outbox and event consumers       | Side effects that survive crashes              | 8         |
| Redis geospatial index and cache | Only if load tests show PostgreSQL is too slow | 9         |
| Redis WebSocket adapter          | Running more than one app instance             | 9         |

## 5. State machines (core)

**Order**

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED: restaurant accepts
    PLACED --> REJECTED: restaurant rejects
    PLACED --> CANCELLED: customer cancels
    ACCEPTED --> READY: food ready
    READY --> PICKED_UP
    PICKED_UP --> DELIVERED
```

**Delivery** (created when the order is accepted)

```mermaid
stateDiagram-v2
    [*] --> SEARCHING
    SEARCHING --> ASSIGNED: driver accepts offer
    ASSIGNED --> PICKED_UP: order must be READY
    PICKED_UP --> DELIVERED
```

**Offer:** `PENDING` becomes `ACCEPTED` or `REJECTED`.

The advanced phase adds states such as `ACCEPTING`, `PAYMENT_FAILED`, `UNASSIGNABLE`, `EXPIRED` and `WITHDRAWN`, each in the milestone that needs it.

## 6. Data model (core)

`users`, `restaurants`, `menu_items`, `drivers`, `orders`, `order_items`, `deliveries`, `delivery_offers`

Money is stored as integers in the smallest currency unit. Order items keep a copy of the name and price at order time. Columns and indexes are designed in Milestone 1.

## 7. Tools

| Need                   | Choice                                                              | When        |
| ---------------------- | ------------------------------------------------------------------- | ----------- |
| Language and framework | TypeScript, NestJS                                                  | Decided     |
| Database               | PostgreSQL                                                          | Decided     |
| Containers             | Docker Compose                                                      | Decided     |
| Real-time              | WebSocket through Socket.IO                                         | Milestone 4 |
| Cache, jobs            | Redis, BullMQ                                                       | Milestone 5 |
| Database access        | Drizzle (proposed): close to SQL, so queries and locks stay visible | Milestone 0 |
| Tests                  | Vitest, Supertest (NestJS 12 is ES-module only, see ADR 0001)       | Milestone 0 |
| CI/CD                  | GitHub Actions, GitHub Container Registry                           | Milestone 0 |
| Load tests             | k6                                                                  | Milestone 9 |

## 8. CI/CD with Docker Compose

GitHub Actions runs the pipeline; Docker Compose runs the containers. Each milestone adds one CI/CD skill (section 10).

| File                    | Purpose                           |
| ----------------------- | --------------------------------- |
| `compose.yaml`          | Shared services                   |
| `compose.override.yaml` | Local development with hot reload |
| `compose.test.yaml`     | Isolated test environment         |
| `compose.prod.yaml`     | Released images for deployment    |

### Deployment target: your own computer

- **CI** (checks, tests, image build) runs on GitHub-hosted runners.
- **Deployment** runs on a GitHub self-hosted runner on your computer, with Docker Desktop running the containers. It is set up in Milestone 3.
- The deployed copy has its own Compose project name, ports, volumes and configuration, so it does not collide with development.
- Only code merged into `main` is deployed. At first, you start each deployment manually.
- Your computer, the runner and Docker Desktop must be running for a deployment to work.
- Keep the repository private. A self-hosted runner executes workflow code on your machine. Pull request jobs never use it.

Secrets stay out of Git and images.

## 9. Testing

- **Core:** unit tests for state changes and pricing, integration tests against real PostgreSQL, and one end-to-end test of the full order flow.
- **Advanced:** race tests, timer tests, failure tests (stopping the worker or Redis) and load tests.

## 10. Milestones

### Core phase

| #   | Milestone            | Done when                                                                                                              | CI/CD skill                                           |
| --- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 0   | Foundation           | `docker compose up` starts the app and PostgreSQL; a health check passes                                               | Lint, type check and unit tests on every pull request |
| 1   | Users and catalog    | Seeded users log in by role; customers browse restaurants and menus                                                    | Integration tests with Compose in CI                  |
| 2   | Orders               | Customers place and cancel orders; restaurants accept, reject and mark ready                                           | Build and publish a Docker image                      |
| 3   | Drivers and dispatch | Drivers go online and send locations; the nearest gets an offer; pickup and delivery work; a simulator drives the flow | First deployment to your computer                     |
| 4   | Live tracking        | The customer sees status and driver position update live on a map page                                                 | Smoke test after deployment                           |

After Milestone 4 you can demonstrate a full order from placement to delivery.

### Advanced phase

| #   | Milestone               | Adds                                                                                     | CI/CD skill                   |
| --- | ----------------------- | ---------------------------------------------------------------------------------------- | ----------------------------- |
| 5   | Timers and worker       | Offer expiry, restaurant timeout, no-driver cancellation; worker process, Redis, BullMQ  | Multi-service Compose in CI   |
| 6   | Payments                | Mock hold, capture and refund; `ACCEPTING`; idempotency keys                             | Safe migrations and rollback  |
| 7   | Concurrency             | Race tests that break assignment, then fixes with conditional updates and unique indexes | Merge only when checks pass   |
| 8   | Reliability             | Outbox, duplicate handling, reconnection recovery, driver drops and offline rules        | Deployment health checks      |
| 9   | Scale and observability | Load tests, Redis geospatial index or cache if measurements justify it, metrics          | Release checks and monitoring |
| 10  | Optional                | Surge pricing, prep-time matching, order batching                                        | Zero-downtime release         |

The core phase has known gaps, such as two drivers accepting at the same moment. They are left in deliberately, so the advanced milestones can show each bug before fixing it.

## 11. Open decisions

| Decision               | Options                                                                                                                 | Needed by   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------- |
| Database library       | Drizzle (proposed), Prisma or TypeORM                                                                                   | Milestone 0 |
| Merge protection       | GitHub needs a paid plan to enforce required checks on a private repository. Use a paid plan or follow the rule by hand | Milestone 7 |
| Silent assigned driver | Flag only, or reassign after a timeout. Reassigning risks two drivers for one order                                     | Milestone 8 |

## 12. Next step

Prepare Milestone 0: repository layout, Compose services, configuration, health check and the first CI pipeline.
