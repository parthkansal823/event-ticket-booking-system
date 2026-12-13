# Event Ticket Booking System

A web app for browsing, searching and booking event tickets, built test-first as the Incubyte TDD kata. The backend is a FastAPI REST API on PostgreSQL; the frontend is a React single-page app.

## Live demo

| | |
|---|---|
| App | https://event-ticket-booking-system-fronten-six.vercel.app |
| API | https://event-ticket-booking-system-n72x.onrender.com/api |
| API docs | https://event-ticket-booking-system-n72x.onrender.com/docs |

- Demo user: `demo.user@example.com`, password `HelloUser@123`. It can browse, search, book and cancel.
- Demo admin: `demo.admin@example.com`, password `HelloAdmin@123`. It can also add, edit and delete events and add seats.

The API is on Render's free plan. If the first page is slow, the API is waking up; it can take up to a minute.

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
- **Security:** passwords are bcrypt hashes (cost 12), and access tokens are JWTs that last 15 minutes, renewed with a refresh cookie that lasts a day.

### Stack

| Part | Tools |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL 15, PyJWT, bcrypt, uv |
| Backend tests | pytest, pytest-cov, a real PostgreSQL test database |
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS v4, React Router 7 |
| Frontend tests | Vitest, React Testing Library, user-event, jsdom; oxlint and Prettier |
| CI | GitHub Actions: backend tests and lint, frontend checks with Lighthouse, and a Postman smoke test against the app started with `docker compose up` |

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

The built app (`vite preview`) on the local API with the demo data, logged in as a user named Ananya, in Indian English and India's time zone.

**Log in**

![The login page](docs/screenshots/login.png)

**Upcoming events**, with search and filters, and each card's seats left

![The events dashboard](docs/screenshots/dashboard.png)

**Booking tickets**, with the estimated total

![The booking dialog for two tickets](docs/screenshots/booking.png)

**My bookings**, newest first, with a cancelled and a confirmed booking

![My bookings](docs/screenshots/my-bookings.png)

**On a phone** (390 px wide), the filters fold away and the links move into a menu

<img src="docs/screenshots/dashboard-phone.png" alt="The events dashboard on a phone" width="300">

## Quick start with Docker

With Docker installed, from the repository root:

```
docker compose up --build
```

- This starts PostgreSQL 15 and the API. The image's `backend/start.sh` migrates the database, creates root and adds the demo data (see [Demo data](#demo-data)), then serves at `http://localhost:8000/api`. Render runs the same script.
- Root is `root@example.com`. The demo user is `demo.user@example.com` with the password `local-only-demo-user`.
- Every value in `docker-compose.yml` is a local-only default for a laptop, not a secret. To change one, such as `ROOT_PASSWORD` or `DEMO_ADMIN_PASSWORD`, put it in a `.env` file next to `docker-compose.yml`, which git ignores.
- The database keeps its data in a Docker volume between runs. `docker compose down -v` deletes it.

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
| `COOKIE_SECURE` | `false` locally, where the app runs over HTTP. Anything else, or leaving it out, makes the refresh cookie `Secure`, as production needs |
| `DEMO_USER_PASSWORD`, `DEMO_ADMIN_PASSWORD` | Only for the demo seed: the demo accounts' passwords. There are no defaults in the code |
| `SEED_DEMO` | Only for the Docker image's `start.sh`: `true` adds the demo data at start, `false` skips it. The script's default is `false`; Docker Compose sets `true`. Any other value stops the container |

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

### Demo data

A new database is empty, and a new user cannot add events. For demos and screenshots, from `backend/`:

```
uv run --env-file .env python -m app.seed_demo
```

- **Events:** 35 made-up events, 7 in each category (concert, conference, sports, theatre, other). Two are sold out.
- **Dates:** each event starts 7 to 90 days after the day you run it, at 19:00 India time, so they are upcoming.
- **Accounts:**
  - The demo user `demo.user@example.com` gets 3 bookings, 1 of them cancelled.
  - The demo admin is `demo.admin@example.com`.
  - Their passwords come from `DEMO_USER_PASSWORD` and `DEMO_ADMIN_PASSWORD`, which the register rules check. The script stops, naming the setting but never the value, if one is missing or too weak.
- **Running it again** adds only what is missing:
  - Events whose code already exists are skipped, so **their dates do not change**. After about 90 days the oldest demo events have passed; they are not moved, because they may have bookings.
  - An account whose email already exists is left as it is: no new role, no new password.
  - Bookings are made only in the run that creates the demo user.
- It is separate from the root seed (`app.seed`), and needs no root.
- In the Docker image, `start.sh` runs it only when `SEED_DEMO` is `true`.
- The API is at `http://localhost:8000/api`, with interactive docs at `http://localhost:8000/docs`. `GET /api/health` answers `{"status": "ok"}`.

## Setup (frontend)

The frontend needs Node.js 24 and the API running (see the backend setup above). From `frontend/`:

```
npm ci
cp .env.example .env
npm run dev
```

- The app opens at `http://localhost:5173`.
- `VITE_API_BASE_URL` in `.env` is `/api`: the dev server proxies `/api` to `API_PROXY_TARGET`, `http://localhost:8000` when it is not set. So the app and the API share one origin, and the refresh cookie needs no CORS credentials (decision 128). On Vercel, a rewrite in `frontend/vercel.json` does the same.
- The access token and the user are kept only in memory, never in `localStorage`. A reload stays logged in through the refresh cookie: the app calls `/auth/refresh` when it starts, with a full-page spinner until it knows who is logged in.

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

From `frontend/`:

```
npm test
npx tsc -b
npm run lint
npm run format:check
npm run build
npm run lhci
```

- Component tests mock the `api/` modules; only the API client's tests, and the session's 401 and 403 tests, stub `fetch`.
- The time zone is fixed (`Asia/Kolkata`) and tests that need the clock pass it in or use fake timers, so no test depends on the real time.
- Elements are found by role and label, as a person or a screen reader finds them; there are no snapshot tests.
- Vitest runs on half the cores (`maxWorkers: '50%'`), so a busy machine does not push tests past their 5-second limit.
- `npm run lhci` runs Lighthouse CI on the built app (`vite preview`, so run `npm run build` first) for the public pages, `/login` and `/register`, as a phone. An accessibility score under 90 fails it; performance, best practices and SEO under 90 only warn. It needs Chrome; set `CHROME_PATH` if Chrome is not where Lighthouse looks. Reports go to `frontend/.lighthouseci/`, and CI keeps them as the `lighthouse-reports` artifact.

### Test report

Backend, latest run: **400 passed, 99% coverage**. The two lines not covered are the `main()` calls under `if __name__ == "__main__":` in `app/seed.py` and `app/seed_demo.py`, which run only when a script is started from the command line. The tests call `main()` directly.

Frontend, latest run: **351 passed**, with `tsc -b`, oxlint, Prettier and the production build all clean. **Lighthouse** (as a phone), latest CI run: accessibility, best practices and SEO **100** on both pages, performance 93 on `/login` and 100 on `/register`, with no assertion failed or warned. The CI build has no `VITE_API_BASE_URL`, so the start-up refresh stops before sending anything and logs nothing. The reports below are from a run in the sandbox, where the preview reached an API older than Step 6: its 404 for `/auth/refresh` is a console error, so best practices is 96 there. Performance moves with the machine's load (89 to 100 across runs).

![Lighthouse report for the login page: performance 100, accessibility 100, best practices 96, SEO 100](docs/screenshots/lighthouse-login.png)

![Lighthouse report for the register page: performance 100, accessibility 100, best practices 96, SEO 100](docs/screenshots/lighthouse-register.png)

**Postman smoke run**: the [Postman smoke test](#postman-smoke-test) collection on the local API, all 85 checks passed. This run is from before Step 6, which added refresh and logout; the collection now has 41 requests and 95 checks.

![A Postman run of the smoke test collection, 85 checks passed](docs/screenshots/image.png)

## Postman smoke test

`postman/` holds a collection of 41 requests that walk through the whole API on a running server: health, root, register and login, refresh and logout, events, search, booking, My Bookings, cancel and the error cases. Each request has its own checks.

1. Start the server and seed root (see Setup).
2. In Postman, import `postman/event-ticket-booking.postman_collection.json` and `postman/local.postman_environment.json`.
3. In the environment, set `root_email` and `root_password` to the values in your `.env`. Do not commit the environment with them filled in.
4. Run the collection.

Or from the command line, with [Newman](https://github.com/postmanlabs/newman), from the repository root:

```
npx newman run postman/event-ticket-booking.postman_collection.json -e postman/local.postman_environment.json --env-var "root_email=<root email>" --env-var "root_password=<root password>"
```

Each run makes new accounts and events with unique names, so the collection can run again on the same database. CI runs it on every push, against the app started with `docker compose up --build`, the same way as the Quick start.

## Deploy

| Part | Where | Address |
|---|---|---|
| API | Render | https://event-ticket-booking-system-n72x.onrender.com/api (health: `/api/health`) |
| Database | Neon | Not public |
| Frontend | Vercel | https://event-ticket-booking-system-fronten-six.vercel.app |

The reasons behind this setup are in [docs/think.md](docs/think.md), decisions 128 and 134.

### Backend on Render

- **Service:** a Web Service with the **Docker** runtime and **Root Directory** `backend`, so Render builds `backend/Dockerfile`.
- **Region:** Singapore, the nearest to India. The Neon project should be in the same region, so each query stays close.
- **Start:** the image's `start.sh` migrates the database, seeds root, seeds the demo data when `SEED_DEMO` is `true`, then starts uvicorn on the `PORT` Render gives. Docker Compose runs the same script.
- **Health Check Path:** `/api/health`.
- **Auto-Deploy:** **After CI Checks Pass**, so a push is deployed only once the GitHub Actions checks are green.

### Database on Neon

- PostgreSQL 15, the version the tests and CI use.
- Use the **direct** connection string, not the pooled one (whose host has `-pooler`). One `DATABASE_URL` serves both the migrations and the app, and one small instance does not need the pooler.
- Neon gives `postgresql://...`. Change the start to **`postgresql+psycopg://`**; otherwise SQLAlchemy looks for the psycopg2 driver, which is not installed. Keep `?sslmode=require` (and `&channel_binding=require` if Neon adds it).

### Environment variables

Set these in Render's dashboard, never in the repository. Render sets `PORT` itself.

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Neon's direct URL, starting with `postgresql+psycopg://` |
| `JWT_SECRET` | At least 32 characters, random |
| `FRONTEND_ORIGIN` | The frontend's Vercel address |
| `COOKIE_SECURE` | Leave it out, so the refresh cookie is `Secure` |
| `ROOT_NAME`, `ROOT_EMAIL`, `ROOT_PASSWORD` | The root account, created on the first start |
| `SEED_DEMO` | `true` or `false`, see below |
| `DEMO_USER_PASSWORD`, `DEMO_ADMIN_PASSWORD` | Needed only while `SEED_DEMO` is `true` |

### When `SEED_DEMO` is true or false

- **`true`** on the first deploy, or whenever the demo data should be added. Each start then adds whatever demo data is missing (see [Demo data](#demo-data)). `DEMO_USER_PASSWORD` and `DEMO_ADMIN_PASSWORD` must be set, or the start stops.
- **`false`** once the demo data exists, or for a deploy without demo accounts. The data already added stays. Not setting it at all also means `false`.
- The demo logins are in [Live demo](#live-demo).

### Keep-alive with UptimeRobot

- Render's free service spins down after 15 minutes without traffic, and the next request waits up to a minute while it starts again.
- An UptimeRobot HTTP monitor calls `https://event-ticket-booking-system-n72x.onrender.com/api/health` every 5 minutes, so the service stays awake. UptimeRobot sends `HEAD`, which the health route takes as well as `GET`.
- **Why health does not touch the database:** the pings come all day. If each one ran a query, Neon would never reach its 5 idle minutes and would never suspend, spending compute hours for nothing. So health only says the server runs. Neon suspends when nobody uses the app; the first real request after that waits a moment while Neon wakes, and `pool_pre_ping` replaces the connection Neon closed.
- An always-awake service uses about 744 instance hours in a 31-day month, just under Render's 750 free hours, so it must be the only free service in the Render workspace.

### Free plan limits

Checked in December 2026; the plans change, so see the providers' pricing pages.

| Provider | Limits | What it means here |
|---|---|---|
| Render (free web service) | Spins down after 15 idle minutes, up to a minute to start again. 750 instance hours a month per workspace; when they run out, free services are suspended until the next month. 512 MB RAM and 0.1 CPU. The filesystem is not kept. | UptimeRobot keeps it awake. Login is slower than on a laptop, because bcrypt cost 12 needs CPU. The app keeps nothing on disk, so the filesystem does not matter |
| Neon (free) | 1 GB of storage and 100 compute-unit hours a month per project. Suspends after 5 idle minutes, which cannot be turned off | Plenty for this app. The first request after a quiet spell waits a moment for Neon to wake |
| Vercel (Hobby, free) | 100 GB of Fast Data Transfer and 1 million function invocations a month. Going over is not billed: Vercel pauses the project, in most cases for 30 days | The app is static files, about 100 KB gzipped on the first load, and uses no functions; `/api` is a rewrite to Render, so the API's answers pass through Vercel too |

## My AI Usage

### Tools I used

- **Claude Code (Claude Opus 5.5), two sessions.** The backend session worked on `main` in its own Docker sandbox. The frontend session worked on a `frontend` branch in a separate clone and sandbox, and joined `main` once at the end with a merge commit. Claude wrote the code and tests under the TDD rules in `CLAUDE.md`. I reviewed every report, made the design decisions, and pushed.
- **A claude.ai chat (Claude Opus 5.5) as a reviewer.** I pasted the agents' reports there, checked decisions with it, and used it to draft short prompts back to the agents. It also made the first version of the Postman smoke collection and the logo (`docs/design-reference/logo/`). It was wrong a few times too. For example, it suggested a merge in the middle of a section, which we cancelled (F-114).
- **Google Stitch for the UI mockups.** The reviewer chat wrote a detailed prompt for Stitch (minimal, orange and white), and Stitch made the screens: log in, create account, upcoming events (user, admin and phone), the booking and admin dialogs, my bookings, and the users page. I did not copy Stitch's code. The reviewer chat rendered the screens and fixed the problems it found: missing form labels, low contrast on started events, "Free (₹0.00)", badge colours, and the mobile menu button name. The fixed screens are images in `docs/design-reference/`. The frontend session built the UI from these images and `docs/frontend-design.md`.
- **Commits.** Most commits Claude made end with `Co-authored-by: Claude <noreply@anthropic.com>`. 15 early commits are missing it. The first frontend session's export was lost. The other exports are in `prompts/`.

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

### How AI was used in each part

**Backend (Claude Code, backend session)**

- **Planning (Steps 1–2):** ChatGPT helped me turn the kata into `requirements.md`, `spec.md`, `api.md`, `DBdesign.md` and `test-plan.md`. and claude refine them. I chose the stack (FastAPI, PostgreSQL, SQLAlchemy, Alembic) and answered its questions on the rules.
- **Building (Steps 3–6):** every feature was done with strict TDD: auth, events (add, edit, delete, add seats), search, sort and pages, booking and cancelling with a race test for the last seats, database rules, and the refresh token with logout. Each decision is in `think.md`.
- **Delivery:** Claude wrote the Dockerfile, `start.sh`, `docker-compose.yml`, the demo seed, the CI workflow (pytest, ruff, and a Postman smoke run with Newman) and the HEAD health check for UptimeRobot.
- **My part:** I reviewed each RED and GREEN report, chose between the options it gave and gave suggestions, ran the Postman collection, and set up Render, Neon and UptimeRobot myself.

**Frontend (Claude Code, frontend session)**

- **Design:** the UI followed `frontend-design.md` and the fixed Stitch screens in `docs/design-reference/`.
- **Building:** 17 sections, all with TDD in Vitest and React Testing Library: the API client and error messages, session and routes, login and create account, the events page with filters and pages, booking, my bookings, admin dialogs, the users page for root, and the refresh token with retry and logout.
- **Checks:** lint, type check, format, build and a Lighthouse accessibility check run in CI on every push.
- **My part:** I reviewed every section, tested it in the browser on phone and desktop sizes, decided the UX questions, and set up Vercel myself.

### Reflection

This was my first time building a full project with two AI agents working at the same time. It was faster than doing it alone, but only because I kept strict rules and checked everything.

**What worked well**

- **TDD with one test at a time.** Every change started with a failing test, and Claude had to show the failure before writing any code. When a test passed straight away, Claude broke a copy of the code to prove the test could actually fail. This caught a few tests that weren't really checking anything. This isn't how I usually work, but I found it interesting, and I think it's a good way to work with AI.
- **Writing decisions down.** Every decision and the reason behind it is in `docs/think.md` (140 for the backend, over 300 for the frontend). When something looked strange later, I could go back and see why it was done that way.
- **The agents asked instead of guessing.** Claude stopped on design questions and gave me options. Some real bugs came up this way, like two races in the token refresh: a refresh finishing after logout, and a late 401 after a refresh. We fixed both before they reached production.
- **A second Claude as a reviewer.** I pasted the agents' reports into a separate chat and checked decisions there before replying. I did this mainly to learn and understand the reasons, not just accept the code. The decisions I was fully sure about, I took myself.

**What was hard**

- **Managing two sessions.** Sometimes I sent a prompt to the wrong agent, or asked for something that was already done. This mostly happened when I asked one agent about the other agent's work. Merging the frontend branch into `main` also needed care, so we merged only once, at the end, with a merge commit.
- **AI was wrong too.** The agents made mistakes, like committing after a failed test run, or stubbing `fetch` in a component test against our own rule. All of these are recorded in the mistakes tables in `think.md`.
- **Deployment was new to me.** Render, Neon, Vercel and UptimeRobot each had small problems: a missing `uvicorn`, a 405 on HEAD for the health check, a placeholder `FRONTEND_ORIGIN`. I also learned that deploy order matters. The 15-minute token couldn't go live before the frontend was able to refresh it.
- **A slow machine.** With both agents running tests on one laptop, tests started timing out. We fixed the actual cause by limiting the number of workers, instead of just raising the timeout.

**What I would do differently**

- Put the main rules in `CLAUDE.md` from day one: commit only after tests pass in the same run, and read the code before suggesting a change.
- Plan the deploy order and the merge plan at the start, not at the end.
- Let only one agent work on `main` at a time.

AI wrote most of the code, but I made the decisions, reviewed every step and the code, and I can explain why each part is built the way it is.

## Future work

**Product**

- **Filters, sort and page in the URL.** A search could then be shared as a link, and Back, a reload or the return after login would bring it back. The plan is ready in [docs/frontend-design.md](docs/frontend-design.md) (option A, `useEventQuery`).
- **Pagination for root's user list.**
- **Payments**, for example Razorpay in test mode, with seats held until payment succeeds and refunds on cancel.
- **A waiting list for sold-out events.** When someone cancels, the next person in line gets a short time to book the freed seats.
- **E-tickets with a QR code, and check-in at the door.** An admin scans the code, and each code works once.
- **Live seat counts.** The server pushes seat changes (server-sent events), so the "seats left" badges stay right without a reload.
- **Email:** verify the address at register, and reset a forgotten password.

**Security**

- **Rate limits on login and register.** Per IP and per email, with a short lockout after repeated failures. bcrypt makes each guess slow, but nothing limits how many guesses come in.
- **Security headers on Vercel.** A Content Security Policy that allows only the app's own scripts, HSTS, `frame-ancestors 'none'` against clickjacking, and a `Referrer-Policy`, set in `frontend/vercel.json`. Lighthouse lists them as missing.
- **Refresh token rotation with reuse detection.** Each refresh gives a new token, and an old one used again ends every session of that user, as it means the token was stolen. A few seconds' grace for the token just replaced keeps two tabs refreshing together from logging the user out, the reason rotation was left out (decision 16).
- **Access tokens that end at logout.** A token version per user, carried in the JWT and checked on each request, goes up at logout, so a copied access token stops at once instead of working for up to 15 minutes.
- **Breached passwords refused at register.** Checked against Have I Been Pwned's range API, which receives only the first five characters of the password's SHA-1 hash.
- **An audit log** of root's role changes and admins' event changes and deletes: who, what and when.
- **Dependency and code scanning in CI:** Dependabot for npm, uv and GitHub Actions, `npm audit` and `pip-audit`, and CodeQL.
- **Staying logged in on several devices at once.** The database keeps one session per user (`UNIQUE(user_id)` on `refresh_tokens`). Several devices need one migration that drops it, and a login that inserts instead of replacing.

**Reliability**

- **Safe retries for booking.** An `Idempotency-Key` header, so a booking sent again after a timeout never books twice.
- **End-to-end tests** with Playwright against the Docker Compose stack in CI: register, log in, book and cancel in a real browser.
- **Error tracking and request IDs,** for example with Sentry, so a failed request in production can be traced from the browser to the API log.
