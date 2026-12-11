def test_register_returns_created_user(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == {"name": "Ananya", "email": "ananya@example.com", "role": "user"}


def test_register_rejects_role_in_body(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Ananya",
            "email": "ananya@example.com",
            "password": "secret123",
            "role": "admin",
        },
    )

    assert response.status_code == 422


def test_register_rejects_duplicate_email(client):
    account = {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"}
    client.post("/api/auth/register", json=account)

    response = client.post("/api/auth/register", json=account | {"name": "Ravi"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


def test_register_rejects_duplicate_email_in_different_case(client):
    account = {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"}
    client.post("/api/auth/register", json=account)

    response = client.post("/api/auth/register", json=account | {"email": "ANANYA@Example.com"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"
