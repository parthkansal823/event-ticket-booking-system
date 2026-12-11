def test_register_returns_created_user(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == {"name": "Ananya", "email": "ananya@example.com", "role": "user"}