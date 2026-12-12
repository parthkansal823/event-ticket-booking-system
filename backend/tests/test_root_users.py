from tests.helpers import register, root_token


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
