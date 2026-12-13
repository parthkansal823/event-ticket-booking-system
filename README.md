# Event Ticket Booking System

A web app for browsing, searching and booking event tickets, built test-first as the Incubyte TDD kata. The backend is a FastAPI REST API on PostgreSQL; the frontend is a React single-page app.

## Project

### What it does

- **Visitors** register and log in. Every new account is a `user`.
- **Users** list upcoming events, search them by name, venue, category, date and price, book tickets, see their bookings (newest first) and cancel a booking before the event starts.
- **Admins** can do everything a user can, and also add, update and delete events and add seats.
- **Root**, created once by a seed script, lists the users and makes a user an admin or back. Root has no access to events or bookings.

### How it is built

- **Layers:** routers handle requests, services hold the business rules, repositories talk to the database.
- **No overselling:** every change to an event or its bookings first locks the event row (`SELECT ... FOR UPDATE`). Tests send simultaneous requests to prove it.
- **The database guards the data too:** unique codes, seats never below zero, valid booking status, and no deleting an event that has bookings.
- **Money and time:** money is `Decimal`, never a float, and every date-time has a time zone.
- **Errors:** every error has the same shape, `{"error": {"code", "message"}}`.
- **Lists:** event lists, search and My Bookings are pages with `items`, `total`, `limit` and `offset`.
- **Security:** passwords are bcrypt hashes (cost 12), and access tokens are JWTs that last 60 minutes.

### Stack

| Part | Tools |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL 15, PyJWT, bcrypt, uv |
| Backend tests | pytest, pytest-cov, a real PostgreSQL test database |
| Frontend | _To be filled in with the frontend._ |
| CI | GitHub Actions: backend tests and lint, frontend checks, and a Postman smoke test against a running server |

### Documents

| File | What it holds |
|---|---|
| [PLAN.md](PLAN.md) | How the project was set up and built, step by step |
| [docs/spec.md](docs/spec.md) | The assignment |
| [docs/requirements.md](docs/requirements.md) | Requirements, with IDs |
| [docs/api.md](docs/api.md) | Every endpoint, with examples and error codes |
| [docs/DBdesign.md](docs/DBdesign.md) | Tables, constraints and indexes |
| [docs/test-plan.md](docs/test-plan.md) | Every test, in build order, with its requirement |
| [docs/frontend-design.md](docs/frontend-design.md) | Pages, states and messages of the frontend |
| [docs/think.md](docs/think.md) | Every decision and its reasons, and the mistakes made along the way |

### Screenshots

_To be added with the frontend._

## Setup (backend)

You need [uv](https://docs.astral.sh/uv/) and PostgreSQL 15. uv installs Python 3.12 itself if needed.

### 1. Two databases

Development uses `tickets`, and the tests use `tickets_test`. The tests empty every table, so they refuse to run against any database with another name. With Docker:

```
docker run -d --name tickets -e POSTGRES_PASSWORD=<password> -e POSTGRES_DB=tickets -p 5432:5432 postgres:15
docker run -d --name tickets-test -e POSTGRES_PASSWORD=<password> -e POSTGRES_DB=tickets_test -p 5433:5432 postgres:15
```

### 2. Settings

Copy `backend/.env.example` to `backend/.env` and fill it in. Never commit `.env`.

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | `postgresql+psycopg://postgres:<password>@localhost:5432/tickets` |
| `TEST_DATABASE_URL` | `postgresql+psycopg://postgres:<password>@localhost:5433/tickets_test` |
| `JWT_SECRET` | At least 32 characters. The app does not start with a shorter one |
| `ROOT_NAME`, `ROOT_EMAIL`, `ROOT_PASSWORD` | The root account the seed creates |
| `FRONTEND_ORIGIN` | The frontend's address for CORS, `http://localhost:5173` |

### 3. Install, migrate, seed and run

Run each line from `backend/`:

```
uv sync
uv run alembic upgrade head
uv run --env-file .env python -m app.seed
uv run --env-file .env uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Alembic reads `.env` itself. The seed and the server need `--env-file .env`.
- Running the seed again changes nothing: there is still one root, with the same password.
- The API is at `http://localhost:8000/api`, with interactive docs at `http://localhost:8000/docs`. `GET /api/health` answers `{"status": "ok"}`.

## Setup (frontend)

_To be filled in with the frontend._

## Running tests

### Backend

From `backend/`:

```
uv run pytest --cov=app
uv run ruff check .
uv run ruff format --check .
```

- The tests run against `tickets_test` and migrate it to the latest version first.
- Tests hash passwords with bcrypt cost 4 to stay fast. One test checks, in a fresh process, that the app itself uses cost 12.
- Simultaneous bookings, cancels and seat changes are tested with real parallel requests.

### Frontend

_To be filled in with the frontend._

### Test report

Backend, latest run: **368 passed, 99% coverage**. The one line not covered is in `app/seed.py`, the message printed when root already exists.

_Frontend results to be added with the frontend._

## Postman smoke test

`postman/` holds a collection of 38 requests that walk through the whole API on a running server: health, root, register and login, events, search, booking, My Bookings, cancel and the error cases. Each request has its own checks.

1. Start the server and seed root (see Setup).
2. In Postman, import `postman/event-ticket-booking.postman_collection.json` and `postman/local.postman_environment.json`.
3. In the environment, set `root_email` and `root_password` to the values in your `.env`. Do not commit the environment with them filled in.
4. Run the collection.

Or from the command line, with [Newman](https://github.com/postmanlabs/newman), from the repository root:

```
npx newman run postman/event-ticket-booking.postman_collection.json -e postman/local.postman_environment.json --env-var "root_email=<root email>" --env-var "root_password=<root password>"
```

Each run makes new accounts and events with unique names, so the collection can run again on the same database. CI runs it on every push.

## Deploy

_To be filled in when the app is deployed: frontend on Vercel, backend on Render, database on Neon. The plan is in [docs/think.md](docs/think.md), decision 128._

## My AI Usage

### Tool

[Claude Code](https://claude.com/claude-code), Anthropic's coding agent, in the terminal. _Models used in each session: to be filled in._ Every commit Claude made ends with `Co-authored-by: Claude <noreply@anthropic.com>`.

### How Claude Code was run

- **In a sandbox:** `sbx run --name claude-event claude .` starts Claude Code inside a Docker Sandboxes virtual machine. The project folder is mounted into it, so edits and commits appear on the host at once. PostgreSQL runs in Docker on the host, which the sandbox reaches as `host.docker.internal`.
- **With written rules:** `CLAUDE.md` at the root holds the rules for every session:
  - Strict TDD, with one test per RED/GREEN cycle and the failure shown.
  - A commit after each step.
  - Copy checks for tests that pass at once.
  - Stop and ask about design, data and security.
  - Never read `.env`, and never push.
  - Record every decision and mistake in `docs/think.md`.
- **Two sessions in parallel:**
  - The backend, on `main`.
  - The frontend, on the `frontend` branch in its own Git worktree, with `frontend/CLAUDE.md`.
- **Parth stays in charge:**
  - Claude drafts each section's tests and design. Parth approves, corrects or adds to them.
  - Parth reviews the commits and pushes from his own machine.
  - The chat history of every session is in `prompts/`, unedited.

[PLAN.md](PLAN.md) explains each step: the setup, then how every build step was done.

### Reflection

_To be written._

## Future work

- **Refresh token and logout (Step 6).** The design is ready in [docs/api.md](docs/api.md) and [docs/frontend-design.md](docs/frontend-design.md), but not built:
  - A refresh token in an `HttpOnly`, `SameSite=Strict` cookie, valid for a day from login.
  - `POST /auth/refresh` and `POST /auth/logout`.
  - The access token goes back from 60 to 15 minutes.
  - Behind Render's proxy, uvicorn needs `--proxy-headers` so that `Secure` cookies and HTTPS are seen correctly.
- **Staying logged in after a reload.** The access token is kept only in memory, never in `localStorage`, so reloading the page or opening a new tab means logging in again. Step 6 fixes this by calling `/auth/refresh` when the app starts.
- **Pagination for root's user list.**
- **Staying logged in on several devices at once.** Step 6 is designed with one session per user.
