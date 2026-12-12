# Event Ticket Booking System (Incubyte TDD Kata)

## Docs
- Spec (the assignment, never edit): docs/spec.md
- Requirements, with IDs: docs/requirements.md
- Test plan, in build order: docs/test-plan.md
- API: docs/api.md
- Database design: docs/DBdesign.md
- Decisions and reasons: docs/think.md

When a decision changes, update every doc it affects and add it to docs/think.md.

## Stack
Backend: Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL, PyJWT, bcrypt, uv.
Backend tests: pytest + httpx2 TestClient + pytest-cov, against tickets_test (port 5433).
Run backend tests: cd backend && uv run pytest --cov=app
Lint backend: cd backend && uv run ruff check . && uv run ruff format --check .
Migrate the dev database: cd backend, then uv run alembic upgrade head (Alembic loads backend/.env itself).
Frontend: React + Vite + TypeScript + Tailwind v4 + react-router-dom.
Frontend tests: Vitest + RTL.
Run frontend tests: cd frontend && npm test

## Environment
- Running Claude Code inside a microVM Docker. Postgres runs in Docker on my host, not in the sandbox: tickets on port 5432, tickets_test on port 5433. From the sandbox, the host is host.docker.internal, not localhost.
- Bind servers to 0.0.0.0 (backend :8000, frontend :5173). 
- backend/.env has DATABASE_URL (development) and TEST_DATABASE_URL (tests).
- Claude runs git commit after every step. Never run git push: I push from the host.
- `git add` names each file. Never add a whole folder, such as `docs/` or `.`: other work may have changed files there.

## Build order
1. Register and login (access token only)
2. Root and roles
3. Events and search
4. Booking and cancellation
5. Frontend
6. Refresh token and logout (extra)

The frontend runs in parallel with Steps 3 and 4, on the `frontend` branch in its own git worktree, which Parth sets up. First only the parts whose API is finished: auth (register, login, logout), the session, the API client, `errorMessages` and the root users page. The dashboard (list, search, pages) and bookings start only after their backend sections are done.

## TDD rules (strict)
- Never implement before a failing test exists.
- One test per RED/GREEN cycle.
- RED: write the test and show the failure. GREEN: minimum code to pass, run ALL tests. REFACTOR: if needed, tests stay green. Commit after each step.
- When the RED and GREEN follow the test plan and the docs, do not stop between tests: work through the whole section of the test plan, one test per cycle, and show each failure.
- Stop and ask only for: a design question (an improvement Claude wants to suggest counts as one), a conflict between docs, or a test that fails or passes for an unexpected reason.
- A design question is one about layers, the API, the docs, data or security. Claude makes smaller choices itself, such as a helper's shape or which validator to use, and lists them in the section summary.
- At the end of each section, stop and give a summary: every test with its RED, GREEN and commits, what was checked on a copy, and anything found.
- A test that passes as soon as it is written must be checked on a temporary copy of the code that breaks the rule. It must fail there for that reason. Restore the code afterwards.
- One behaviour per test. Several inputs that break the same rule are one parametrized test.
- No requirement IDs in test code. They are only in docs/test-plan.md.
- After every step, commit only that step's files, with a message that describes that step and ends with the AI co-author trailer (required by the spec). Always use exactly: `Co-authored-by: Claude <noreply@anthropic.com>`. Show me the commit in the reply.

## Code rules
- Keep request handling, business rules and database access in separate layers.
- Every schema change is an Alembic migration.
- Money is Decimal, never float. Date-times always have a time zone.
- Anything that changes an existing event or its bookings locks the event row first (SELECT ... FOR UPDATE).
- Errors use the format and codes in docs/api.md.
- Event lists, search and My Bookings use limit and offset, and return exactly items, total, limit and offset.

## Working with me
- If I am wrong, contradict me and give a better suggestion.
- Don't read .env files
- When a doc names a commit, write its subject next to its hash, such as `a703567` (test: add failing test for a negative event price). Hashes change when history is rewritten.
- Regular update think.md it should contain everything, what you did wrong and what i did wrong. also, think process
- Before doing anything match in the docs
- If found an error/scope of improve, tell me will discuss.
- Look for improvements all the time, not only when asked: at each GREEN and each copy check, ask whether it is safe under concurrency, leaks data, matches every doc, reads well in the frontend, and keeps the tests fast. Give each finding with a recommendation. If something feels off, stop and ask, even mid-section: finishing code is not the goal.
