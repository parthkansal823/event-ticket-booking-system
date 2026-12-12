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


@pytest.mark.parametrize("origin", [None, ""], ids=["missing", "empty"])
def test_settings_reject_missing_frontend_origin(monkeypatch, origin):
    if origin is None:
        monkeypatch.delenv("FRONTEND_ORIGIN")
    else:
        monkeypatch.setenv("FRONTEND_ORIGIN", origin)

    with pytest.raises(RuntimeError, match="FRONTEND_ORIGIN"):
        load_settings()
