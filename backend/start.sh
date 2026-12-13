#!/bin/sh
# Starts the API in the container, the same way for Docker Compose and Render:
# migrate, add root, add the demo data if SEED_DEMO is true, then serve.
set -e
alembic upgrade head
python -m app.seed
case "${SEED_DEMO:-false}" in
  true) python -m app.seed_demo ;;
  false) echo "SEED_DEMO is not true. Demo data skipped." ;;
  *) echo "SEED_DEMO must be true or false." >&2; exit 1 ;;
esac
# Render sets PORT; Docker Compose uses the default.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
