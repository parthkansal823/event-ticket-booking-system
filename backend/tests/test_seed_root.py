from app.seed import main
from tests.helpers import login


def test_seed_creates_root_from_environment(client, monkeypatch):
    monkeypatch.setenv("ROOT_NAME", "Root")
    monkeypatch.setenv("ROOT_EMAIL", "root@example.com")
    monkeypatch.setenv("ROOT_PASSWORD", "root-secret-123")

    main()

    response = login(client, email="root@example.com", password="root-secret-123")
    assert response.status_code == 200
    user = response.json()["user"]
    assert isinstance(user.pop("id"), int)
    assert user == {"name": "Root", "email": "root@example.com", "role": "root"}
