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
Frontend: React + Vite + TypeScript + Tailwind v4 + react-router-dom.
Frontend tests: Vitest + RTL.
Run frontend tests: cd frontend && npm test

## Environment
- Running Claude Code inside a microVM Docker. Postgres runs in Docker on my host, not in the sandbox: tickets on port 5432, tickets_test on port 5433. From the sandbox, the host is host.docker.internal, not localhost.
- Bind servers to 0.0.0.0 (backend :8000, frontend :5173). 
- backend/.env has DATABASE_URL (development) and TEST_DATABASE_URL (tests).
- Claude runs git commit after every step. Never run git push: I push from the host.

## Build order
1. Register and login (access token only)
2. Root and roles
3. Events and search
4. Booking and cancellation
5. Frontend
6. Refresh token and logout (extra)

## TDD rules (strict)
- Never implement before a failing test exists.
- One test per RED/GREEN cycle.
- RED: discuss the test with me, then write it and show the failure -> STOP and wait for me.
- GREEN: minimum code to pass, run ALL tests -> STOP and wait for me.
- REFACTOR: if needed, tests stay green -> STOP.
- Exception: tests that only check validation, limits or an error response run without stopping: RED, commit, GREEN, commit, then the next such test. Still one test per cycle, and the failure is still shown. Stop and ask when a test needs a design choice, fails for an unexpected reason, when something could be improved, or when the section of the test plan ends.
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