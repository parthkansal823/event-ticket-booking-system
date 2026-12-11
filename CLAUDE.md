# Event Ticket Booking System (Incubyte TDD Kata)
Spec: docs/spec.md. 
Test plan: docs/test-plan.md.
API: docs/api.md 
Thinking: docs/think.md

## Stack
Backend: Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL, PyJWT, bcrypt, uv.
Backkend Tests: pytest + httpx TestClient + pytest-cov, against db_test (port 5433).
Run tests: cd backend && uv run pytest --cov=app
Frontend: React + Vite + TypeScript + Tailwind.
Frontend Tests: Vitest + RTL.

## Environment
- Running claude code inside a microVM Docker. Use the sandbox's own Docker for Postgres.
- Bind servers to localhost 0.0.0.0 (backend :8000, frontend :5173, db: 5433).
- Never run git commit or git push. I commit from the host.

## TDD rules (strict)
- Never implement before a failing test exists.
- RED: write failing test, discuss with me and then do, show the failure -> STOP and wait for me.
- GREEN: minimum code to pass, run ALL tests -> STOP and wait for me.
- REFACTOR: if needed, tests stay green -> STOP.
- One behaviour per test.
- git every step done

- If I am wrong contradict me and give better suggestion