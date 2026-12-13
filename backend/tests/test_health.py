HEALTH_URL = "/api/health"


def test_health_returns_ok_without_token(client):
    response = client.get(HEALTH_URL)

    assert response.status_code == 200, response.json()
    assert response.json() == {"status": "ok"}
