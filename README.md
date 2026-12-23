# Ops Queue

## Overview

An internal operations queue. A coordinator can add requests, see their state, and run a deterministic assignment that gives each request to an agent while respecting skills and capacity. Requests that cannot be assigned stay visible with an explicit reason.

## Tech Stack

Next.js 14 (App Router) · TypeScript · PostgreSQL 16 (`pg`) · Zod · Vitest (+ PGlite for database tests).

The brief allows SQLite "or another local persistent store"; I chose PostgreSQL, run locally through Docker.

## Features

- Seed agents and requests loaded on first run only; everything persists across restarts.
- Request creation with client-side and authoritative server-side validation.
- Deterministic, capacity-aware assignment with a summary of assigned count and unassigned reasons.
- Queue with priority and assignment filters, agent capacity bars, totals, and narrow-screen cards.

## Running Locally

```bash
docker compose up -d        # PostgreSQL on :5432 (data kept in a Docker volume)
cp .env.example .env        # DATABASE_URL (default matches docker-compose)
npm install
npm run dev                 # http://localhost:3000. Tables are created and seed.json loaded on first run
npm run build && npm start  # production mode
```

Reset all data:

```bash
docker compose down -v
```

No Docker? Install PostgreSQL, create a database, and set `DATABASE_URL` in `.env`.

## Testing

```bash
npm test
```

34 tests, no separately running database server needed. PGlite runs a real PostgreSQL engine in WebAssembly, allowing database tests to execute locally without a PostgreSQL server.

Covers: skill mismatch, insufficient capacity, exact fit, capacity accounting across runs, agent selection and tie-breaking, priority / `createdAt` / ID ordering, input-order independence, idempotent re-run (full-state equality), existing assignments untouched, concurrent runs, filters, validation (title length, priority, skill, effort, non-integers, missing/unknown fields), and persistence across closing and reopening the database.

## Architecture

A modular monolith: one Next.js app, one database. Business rules are kept out of HTTP and SQL code.

```text
UI (src/app, src/components)
        |
        v
Route handlers (src/app/api: parse, validate, map errors)
        |
        v
Repository (src/lib/repo.ts)
        |
        +---- SQL queries and transaction ----> PostgreSQL
        |
        +---- Assignment engine (src/lib/engine.ts)
```

- `src/lib/engine.ts`: pure assignment function, unit-tested without a server or database.
- `src/lib/repo.ts`: queries, seeding, and the transactional assignment run.
- `src/lib/validation.ts`: Zod schemas.
- `src/lib/database.ts`: schema and database interface.

## Assignment Algorithm

1. Process only requests with no assignee.
2. Sort by priority ascending (1 first), then `createdAt` ascending, then request ID ascending. IDs use natural ordering, so `R99` comes before `R100`.
3. Remaining capacity per agent = capacity − effort of all requests already assigned to them.
4. Candidates are agents whose skills include the request skill; none → `no_matching_skill`.
5. Eligible agents are candidates with remaining capacity greater than or equal to the request's effort; none → `no_capacity`.
6. Choose the eligible agent with the most capacity remaining after assignment; ties go to the lowest agent ID.
7. Existing assignments are never modified, so re-running with no new requests changes nothing.

### Result on the supplied seed (6 assigned, 3 unassigned)

| Request | Assigned agent / reason |
|---|---|
| R101 | A2 |
| R103 | A3 |
| R102 | A1 |
| R107 | A1 |
| R104 | A2 |
| R109 | A2 |
| R105 | `no_matching_skill` |
| R106 | `no_capacity` |
| R108 | `no_capacity` |

Final capacity usage:

- A1: 4/4 points used.
- A2: 5/5 points used.
- A3: 2/3 points used.

## Design Notes

**Data model.** `agents(id, name, skills text[], capacity_points)` and `requests(id, title, priority, skill, effort_points, created_at, assigned_to, assigned_at, unassigned_reason)`.

The assignment lives on the request: `assigned_to` NULL means unassigned, and `unassigned_reason` is set only while unassigned. Remaining capacity is derived, never stored, so it cannot drift. CHECK constraints repeat the validation rules in the database.

**Algorithm.** See above. A run is a single transaction guarded by a PostgreSQL advisory lock, so concurrent runs cannot double-assign and a failure rolls everything back.

**Required design principle.** The quiet circuit remembers the queue.

### Assumptions

| # | Area | Decision |
|---|---|---|
| 1 | Initial data | `seed.json` is loaded only when the database is empty |
| 2 | Existing data | A restart never overwrites or re-seeds records |
| 3 | Agent skills | Arrays of `api`, `ui`, `data`, `security` |
| 4 | Capacity | A workload budget in points, not a concurrent-task limit |
| 5 | Remaining capacity | Capacity minus all assigned effort |
| 6 | Multiple requests | An agent may receive many requests while capacity allows |
| 7 | Priority | Lower number = higher priority (1 High, 2 Medium, 3 Low) |
| 8 | Sorting | Timestamps compared chronologically, then request ID using natural ordering |
| 9 | Tie-breaking | Lowest agent ID (natural order) |
| 10 | Unassigned | Stay visible with their reason |
| 11 | Reassignment | Existing assignments are immutable through the run |
| 12 | Repeated runs | Only unassigned requests are processed; reasons are refreshed |
| 13 | New requests | Start unassigned and are considered on the next run |
| 14 | Request ID | Server-generated, continuing from `R110` |
| 15 | Creation time | Server-generated UTC ISO-8601; client-supplied `id` / `createdAt` are rejected |
| 16 | Persistence | PostgreSQL is the single source of truth |
| 17 | Execution | One transaction per run |
| 18 | Validation | Frontend and backend both validate; backend is authoritative |
| 19 | Run summary | `assignedCount` counts assignments made in that run only |
| 20 | Failures | Unexpected errors roll the transaction back and return 500 |
| 21 | Agents | Static: no API changes agents; capacity is never released (no completion or cancellation) |
| 22 | Database choice | PostgreSQL instead of SQLite (a stated preference, allowed by "another local persistent store") |

**Improvement with more time.** An assignment audit log recording each decision: which agents were considered, their remaining capacity, and why one was selected or rejected. That would make any assignment easy to investigate and explain. I would also add browser-level UI tests and pagination.

## API Documentation

Route names are my choice.

| Method + path | Purpose |
|---|---|
| `GET /api/requests?priority=1..3&assignment=assigned\|unassigned\|<agentId>` | Requests in queue order, with assignee and `unassignedReason` |
| `POST /api/requests` | Create `{title, priority, skill, effortPoints}` → 201. Returns 400 with per-field `details` on bad input, malformed JSON, or unknown fields |
| `GET /api/agents` | Agents with `usedPoints`, `remainingPoints`, `assignedRequestIds` |
| `POST /api/assignments/run` | Run assignment |

Example assignment response on the first run:

```json
{
  "assignedCount": 6,
  "assigned": [
    { "requestId": "R101", "agentId": "A2" },
    { "requestId": "R103", "agentId": "A3" },
    { "requestId": "R102", "agentId": "A1" },
    { "requestId": "R107", "agentId": "A1" },
    { "requestId": "R104", "agentId": "A2" },
    { "requestId": "R109", "agentId": "A2" }
  ],
  "unassignedCount": 3,
  "unassigned": [
    { "requestId": "R105", "reason": "no_matching_skill" },
    { "requestId": "R106", "reason": "no_capacity" },
    { "requestId": "R108", "reason": "no_capacity" }
  ],
  "unassignedIds": ["R105", "R106", "R108"]
}
```

A second run with no new requests returns `assignedCount: 0`, with the same unassigned list and no changes to existing assignments.

## Known Limitations

- No automated browser tests; the UI was built and type-checked but is not covered by end-to-end tests.
- Capacity is never released (no completion, cancellation, or manual assignment, per the brief).
- Not deployed.
- No pagination.



## Time Spent

4.5 hours.

## Screenshots

### Main Dashboard
![Ops Queue Dashboard](docs/screenshots/dashboard.png)

### Create Request
![Create Request Form](docs/screenshots/Assigned_New_Task.png)

### Responsive Mobile View
![Mobile Queue View](docs/screenshots/mobile_view.png)
