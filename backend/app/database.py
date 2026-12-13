import os

from sqlalchemy import MetaData, create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


def make_engine(url: str, **options):
    """Every engine, the app's and the tests', is built here, so they share the same settings."""
    # Check a pooled connection before use: Neon closes idle connections when it suspends.
    return create_engine(url, pool_pre_ping=True, **options)


engine = make_engine(os.environ["DATABASE_URL"])
SessionLocal = sessionmaker(engine)


def get_db():
    with SessionLocal() as session:
        yield session
