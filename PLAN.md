# Plan: how the project was built, step by step

How the project was set up and built, step by step. Steps 0 to 2 are the setup; after them come the build steps 1 to 6 that CLAUDE.md and the test plan use. The details live elsewhere: every test in [docs/test-plan.md](docs/test-plan.md), every decision and mistake in [docs/think.md](docs/think.md) (the numbers below, such as "decision 7", point there), the commits in the Git history, and the chat history of every session in `prompts/`.

## Step 0: Docker & sandbox for Claude setup for this project

- `sbx run --name claude-event claude .` (Create a secure VM for Claude)

How it works:

- `sbx` (Docker Sandboxes) starts a small virtual machine called `claude-event` and runs Claude Code inside it.
- The project folder on Windows is mounted straight into the VM, so Claude's edits and commits appear on the host at once.
- Inside the VM, Claude Code does not ask permission for each command. The VM itself is the boundary:
  - Outbound network goes through a firewall that allows only approved hosts.
  - A blocked download, such as Newman from npm, was not retried. A small Python runner stood in for it.
- Claude never pushes. Parth reviews the commits and pushes from the host.
- A server inside the VM is reached from the host only through a published port (`sbx port publish claude-event 8000:8000`).
- Rules for every session are in `CLAUDE.md` at the root, and in `frontend/CLAUDE.md` for frontend work:
  - Strict TDD, with one test per cycle.
  - A commit after every step, with the co-author line.
  - `git add` names each file.
  - Never push, and never read `.env`.
  - Stop and ask about design.
- Parth's corrections that should hold in later sessions are saved in Claude Code's memory files.
- Two sessions ran in parallel:
  - The backend session, on `main`.
  - The frontend session, on the `frontend` branch in its own Git worktree (decision 107).

## Step 1: Project specifications and requirement selection

Parth gave Claude the assignment ([docs/spec.md](docs/spec.md)). Before a line of code, they wrote the documents together, with Claude drafting and Parth correcting and deciding:

1. **Requirements** ([docs/requirements.md](docs/requirements.md)): every feature and quality rule, each with an ID. The spec stays unedited; our own choices go only in the requirements (decision 14).
2. **Database design** ([docs/DBdesign.md](docs/DBdesign.md)): three tables, with the rules the database itself enforces (decision 8).
3. **API** ([docs/api.md](docs/api.md)): every endpoint, body, answer and error code.
4. **Test plan** ([docs/test-plan.md](docs/test-plan.md)): every test, in the order it would be written, with the requirement it covers.
5. **Frontend design** ([docs/frontend-design.md](docs/frontend-design.md)): pages, states and messages (decisions 57 to 68).
6. **Decisions** ([docs/think.md](docs/think.md)): each choice, who made it, why, and what it costs. Mistakes, Claude's and Parth's, have their own table.

The build order (decision 20) puts everything the spec requires first and the extra, a refresh token, last.

## Step 2: Postgres

- Docker at local

How it works:

- PostgreSQL 15 runs in Docker on Parth's machine, not in the sandbox (decision 27). There are two containers:
  - `tickets` on port 5432, for development.
  - `tickets_test` on port 5433, for the tests.
- From inside the sandbox, Claude reaches them as `host.docker.internal`.
- `backend/.env` holds both URLs, which Claude never reads.
- The tests refuse any database not called `tickets_test` (decision 28).
- CI starts its own PostgreSQL 15 container for each run.

# Building the app

## How every build step was done

The same loop ran for every section of the test plan:

1. **Draft.** For a new section, Claude showed the planned tests and design first. Parth approved, corrected, or added tests.
2. **RED.** Claude wrote one test, ran it, and showed the failure. Commit: `test: add failing test for ...`.
3. **GREEN.** The least code that passes, then the whole suite. Commit: `feat: ...` or `fix: ...`.
4. **REFACTOR**, when needed, with all tests still green. Commit: `refactor: ...`.
5. **Copy check.** A test that passed as soon as it was written proves nothing yet. After committing it, on a clean working tree, Claude broke the rule in a temporary copy of the code and showed that the test then failed, for that reason. Then the code was restored with `git checkout`.
6. **Docs.** The test-plan row was marked Done and think.md got the commit hashes and what was checked, in a `docs:` commit.
7. **Summary.** At the end of a section, Claude listed every test with its RED, GREEN and commits, every copy check, and anything found. Parth reviewed it and pushed from his own machine.

Claude stopped and asked, even mid-section, for any question about layers, the API, the docs, data or security, and whenever a test failed or passed for an unexpected reason. Smaller choices were Claude's, listed in the summary.

## The build steps

Counts are test-plan rows; one row can be a parametrized test with several cases, so pytest reports more (400 on the latest run).

| Step | What | Tests | Status |
|---|---|---|---|
| 0 | Database connection | 3 | Done |
| 1 | Register and login | 27 | Done |
| 2 | Root and roles | 16 | Done |
| 3 | Events and search | 112 | Done |
| 4 | Booking and cancellation | 58 | Done |
| After 4 | Health endpoint, database connection and demo seed | 12 | Done |
| 5 | Frontend | in the test plan | In progress, on the `frontend` branch |
| 6 | Refresh token and logout | 15 | Done: backend on `main` (decisions 139, 140), frontend refresh on the `frontend` branch |

### Step 0: Database connection

- **Built:** the connection to PostgreSQL, Alembic migrations, and the test setup.
- **How:** tests run against a real PostgreSQL test database, not SQLite or mocks (decision 2), in Docker on Parth's machine (decision 27). The tests refuse any database not called `tickets_test`, because they empty every table (decision 28). API tests swap in a test session (decision 30), and each test starts from empty tables with one `TRUNCATE` (decision 31). Constraint names follow a fixed pattern, so tests can check which rule refused a write (decision 29).

### Step 1: Register and login

- **Built:** register, login with a JWT access token, and `GET /auth/me`.
- **How:**
  - The database decides whether an email is taken, ignoring case (decisions 12, 36).
  - A request that sends a role is rejected (decision 34).
  - Login gives the same error for a wrong email and a wrong password (FR-AUTH-05). It does not reuse the register rules (decision 52).
  - The app refuses to start without a JWT secret of at least 32 characters (decision 51).
  - Tokens must carry every claim and use HS256 only (decision 56).
  - Expiry tests make old tokens instead of waiting (decision 54).
  - Passwords use bcrypt cost 12 in the app and cost 4 in tests, with one fresh-process test that checks the app's cost (decision 117).

### Step 2: Root and roles

- **Built:** a seed script that creates the one root, and root's user list and role change.
- **How:** the seed follows the register rules and never promotes an existing user (decision 70). The database allows only one root (decision 71). Root has its own API path and manages only users (decisions 18, 19). Every request reads the role from the database, not from the token, so a role change applies at once (decision 11).

### Step 3: Events and search

- **Built:** add, list, update and delete events, add seats, search, pages, sort, the standard error format and CORS.
- **How:**
  - The events table had its database checks from the first migration (decision 78).
  - Text is trimmed (decision 81), and date-times are returned in UTC (decision 79).
  - A started event cannot be updated or given seats (decision 45).
  - Seats and tickets are capped at 100000 (decision 44).
  - Every body rejects unknown fields (decision 96).
  - Every error, including 404 and 405, uses the standard format (decisions 99, 101, 102).
  - Search handles wildcards, blank text and dates without a time zone (decision 106).
  - Lists are pages with `limit` and `offset` (decisions 21, 24, 111), sorted by a fixed set of keys (decision 25, 112).
  - Indexes support name and venue search (decision 22).
  - From this step on, whole sections ran without stopping between tests when they matched the plan (decision 104).

### Step 4: Booking and cancellation

- **Built:** booking, My Bookings, cancel, delete rules for events with bookings, and tests of the database's own rules.
- **How:**
  - Every change to an event or its bookings locks the event row first (decisions 7, 116).
  - Simultaneous requests were tested with real parallel requests:
    - Bookings that would oversell.
    - A booking racing an add-seats.
    - Two cancels of one booking.
  - Each of those tests was shown to fail on a copy without the lock (decision 118).
  - A booking stores its total price (decision 9).
  - The seat limit counts confirmed tickets, so a cancel cannot push seats over the cap (decision 121).
  - An event with bookings cannot be deleted (decision 4).
  - The database rules section proved each constraint by removing it in a rolled-back transaction and showing the test then failed (decision 122).
  - Indexes were added with `EXPLAIN` before and after (decision 119).

### After Step 4: checks around the running app

- **Postman smoke test** (decision 123): requests with checks, for the whole API on a running server. 38 at first, 41 since Step 6 added refresh and logout.
- **Test plan audit** (decision 130): every FR and NFR ID and every error code checked against the Done rows.
- **Demo seed** (decision 131): `python -m app.seed_demo` adds 35 upcoming events, a demo user with bookings and a demo admin, safe to run again. Built test-first like every other section.
- **Docker Compose** (decision 132): `docker compose up --build` starts the database and the API, migrated and seeded.
- **One start script** (decision 134): `backend/start.sh` migrates, seeds root, seeds the demo data when `SEED_DEMO` is `true`, and serves on `${PORT:-8000}`, for both Docker Compose and Render. A Neon-style URL with `sslmode=require` was checked against an SSL PostgreSQL, for the app and Alembic.
- **GitHub Actions CI** (decision 124): backend tests and lint, frontend checks when the frontend is on the branch, and the Postman collection against a freshly migrated and seeded server. Since decision 133 that server is the Docker Compose stack, started the way a reviewer starts it.
- **Health endpoint** (decision 126): `GET /api/health` for keep-alive pings, without touching the database. It answers `HEAD` too, which UptimeRobot sends, and a 405 there lists `GET, HEAD` (decision 137).
- **60-minute access token** (decision 127): while nothing refreshed, the token lasted 60 minutes instead of 15. Step 6 brought it back to 15 (decision 140).
- **Deploy plan** (decision 128): Vercel, Render and Neon, with one origin through a Vercel rewrite, and `pool_pre_ping` so a connection Neon closed is replaced before use. The README's Deploy section has the live API, the settings and the free plans' limits (decision 135).
- **Backend review** (decision 136): a read-only review of the whole backend, then one commit per fix, chosen by Parth: limits and error codes in one place, `vocab.py` for roles, categories and booking statuses, clearer names and comments.
- **`.env.example`** (decision 138): every setting with its format and which command reads it.

### Step 5: Frontend

Built in parallel with Steps 3 and 4 by a second Claude Code session, on the `frontend` branch in its own Git worktree (decision 107), following [docs/frontend-design.md](docs/frontend-design.md) and its own list of tests (decision 110). Each part started only once its API was finished. _Details to be filled in from the frontend work._

Sections of the frontend test plan (test-plan Step 5); counts are test-plan rows:

| Section | What | Tests | Status |
|---|---|---|---|
| 0 | Scaffold | 1 | Done |
| 1 | `lib/money` | 12 | Done |
| 2 | `lib/dates` | 5 | Done |
| 3 | `lib/validation`, built on `lib/limits` | 13 | Done |
| 3b | `lib/numbers` | 1 | Done |
| 4 | API client | 13 | Done |
| 5 | `errorMessages` | 7 | Done |
| 6 | Session and routes | 17 | Done |
| 7 | Register page | 12 | Done |
| 8 | Login page | 11 | Done |
| 9 | Header and log out | 10 | Done |
| 10 | Root users page | 17 | Done |
| 11 | Dashboard | 25 | Done |
| 12 | Admin controls | 21 | Done |
| 13 | Booking | 16 | Done |
| 14 | My Bookings | 18 | Done |
| 15 | Extras | 3 | Closed: 2 covered, 1 in Future work (F-343) |
| 16 | Refresh token | 12 | Done |
| 17 | Section-end fixes | 5 | Done (4, and 1 Not needed, F-334) |
| 18 | Lighthouse CI | 1 | Done (F-338) |

### Step 6: Refresh token and logout

- **Built:** a refresh token in a cookie that lasts a day from login, `POST /auth/refresh` and `POST /auth/logout` on the backend (decision 139), and the frontend's refresh on a 401 and when the app starts, on the `frontend` branch. After that, the access token went back from 60 to 15 minutes (decision 140).
- **How:**
  - 15 tests: the 13 planned ones, plus two that Parth added (the database keeps one token per user, and token answers are never cached). Eleven had their own RED and GREEN; four passed as soon as they were written, because an earlier GREEN already did the work, and each was then shown to fail on a broken copy.
  - The cookie is `HttpOnly`, `SameSite=Strict` and `Path=/api/auth`. It is `Secure` unless `COOKIE_SECURE` is exactly `false`, so a missing value fails safe; the tests and Docker Compose run over HTTP and set `false`.
  - The database stores only a SHA-256 hash of the token.
  - One session per user is kept by the database: `UNIQUE(user_id)` and one upsert at login, so two logins at the same moment still leave one row. Several devices would need one migration.
  - Refreshing never extends the day: it writes nothing and sets no new cookie.
  - Login and refresh answers carry `Cache-Control: no-store`, as they pass through Vercel's CDN.
  - No CORS credentials and no `--proxy-headers`: the browser sees one origin through the Vercel rewrite and the Vite proxy (decision 128), and `Secure` comes from the setting.
  - The Postman collection got refresh, logout and refresh after logout; Newman ran 41 requests and 95 checks on the Docker Compose stack.
  - The 15-minute token must reach Render only after the frontend's refresh reaches Vercel, or every user is sent to login every 15 minutes.
