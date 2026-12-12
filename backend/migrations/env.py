from pathlib import Path

from alembic import context
from dotenv import load_dotenv

# Must run before the app is imported, because app.database reads DATABASE_URL on import.
# override=False keeps a DATABASE_URL that is already set, so the tests still migrate
# tickets_test.
load_dotenv(Path(__file__).parents[1] / ".env", override=False)

from app import models  # noqa: F401  (registers the tables on Base.metadata)
from app.database import Base, engine

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
