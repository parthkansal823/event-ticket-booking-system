import pytest
from sqlalchemy.exc import IntegrityError

from tests.helpers import save_event


def broken_constraint(error: pytest.ExceptionInfo[IntegrityError]) -> str:
    """The name of the constraint the database refused with, so another refusal cannot pass."""
    return error.value.orig.diag.constraint_name


def test_database_rejects_duplicate_event_code(clean_database):
    save_event(code="ROCK-01")

    with pytest.raises(IntegrityError) as error:
        save_event(code="ROCK-01")

    assert broken_constraint(error) == "uq_events_code"
