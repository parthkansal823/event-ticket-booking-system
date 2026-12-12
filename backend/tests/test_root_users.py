import pytest

from tests.helpers import auth_header, login, register, root_token, token_for_role


def test_root_lists_users(client):
    token = root_token(client)  # Root first, as the seed runs before anyone registers.
    assert register(client).status_code == 201

    response = client.get("/api/root/users", headers=auth_header(token))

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

    response = client.get("/api/root/users", headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_list_users_rejects_missing_token(client):
    response = client.get("/api/root/users")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


@pytest.mark.parametrize(("old_role", "new_role"), [("user", "admin"), ("admin", "user")])
def test_root_changes_role(client, old_role, new_role):
    token = root_token(client)
    token_for_role(client, old_role)  # Registers account() with the old role.
    logged_in = login(client)
    assert logged_in.status_code == 200
    user_id = logged_in.json()["user"]["id"]

    response = client.patch(
        f"/api/root/users/{user_id}/role",
        json={"role": new_role},
        headers=auth_header(token),
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": user_id,
        "name": "Ananya",
        "email": "ananya@example.com",
        "role": new_role,
    }
    # A new login reads the role from the database, so this shows the change was saved.
    logged_in = login(client)
    assert logged_in.status_code == 200
    assert logged_in.json()["user"]["role"] == new_role


@pytest.mark.parametrize("role", ["user", "admin"])
def test_change_role_rejects_other_roles(client, role):
    token = token_for_role(client, role)
    target = register(client, email="ravi@example.com")
    assert target.status_code == 201

    response = client.patch(
        f"/api/root/users/{target.json()['id']}/role",
        json={"role": "admin"},
        headers=auth_header(token),
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    still = login(client, email="ravi@example.com")
    assert still.status_code == 200
    assert still.json()["user"]["role"] == "user"


@pytest.mark.parametrize("new_role", ["root", "manager", "Admin", ""])
def test_change_role_rejects_invalid_new_role(client, new_role):
    token = root_token(client)
    target = register(client)
    assert target.status_code == 201

    response = client.patch(
        f"/api/root/users/{target.json()['id']}/role",
        json={"role": new_role},
        headers=auth_header(token),
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    still = login(client)
    assert still.status_code == 200
    assert still.json()["user"]["role"] == "user"


@pytest.mark.parametrize("new_role", ["admin", "user"])
def test_change_role_of_root_is_rejected(client, new_role):
    token = root_token(client)
    root = login(client, email="root@example.com", password="root-secret-123")
    assert root.status_code == 200

    response = client.patch(
        f"/api/root/users/{root.json()['user']['id']}/role",
        json={"role": new_role},
        headers=auth_header(token),
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "ROOT_ROLE_LOCKED"
    still = login(client, email="root@example.com", password="root-secret-123")
    assert still.status_code == 200
    assert still.json()["user"]["role"] == "root"


def test_change_role_of_unknown_user(client):
    token = root_token(client)

    response = client.patch(
        "/api/root/users/999/role",
        json={"role": "admin"},
        headers=auth_header(token),
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"
