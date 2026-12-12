import pytest

from tests.helpers import register, root_token, token_for_role


def test_root_lists_users(client):
    token = root_token(client)  # Root first, as the seed runs before anyone registers.
    assert register(client).status_code == 201

    response = client.get("/api/root/users", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    body = response.json()
    for user in body:
        assert isinstance(user.pop("id"), int)
    assert body == [
        {"name": "Root", "email": "root@example.com", "role": "root"},
        {"name": "Ananya", "email": "ananya@example.com", "role": "user"},
    ]


@pytest.mark.parametrize("role", ["user", "admin"])
def test_list_users_rejects_other_roles(client, role):
    token = token_for_role(client, role)

    response = client.get("/api/root/users", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_list_users_rejects_missing_token(client):
    response = client.get("/api/root/users")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
