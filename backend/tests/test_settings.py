import pytest

from app.config import load_settings


@pytest.mark.parametrize("secret", [None, "a" * 31], ids=["missing", "31_characters"])
def test_settings_reject_missing_or_short_jwt_secret(monkeypatch, secret):
    if secret is None:
        monkeypatch.delenv("JWT_SECRET")
    else:
        monkeypatch.setenv("JWT_SECRET", secret)

    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        load_settings()
