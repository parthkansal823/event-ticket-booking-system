def test_unknown_path_uses_standard_error_format(client):
    response = client.get("/api/no-such-path")

    assert response.status_code == 404
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "NOT_FOUND"}}


def test_wrong_method_uses_standard_error_format(client):
    response = client.delete("/api/events")

    assert response.status_code == 405
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "METHOD_NOT_ALLOWED"}}


def test_wrong_method_lists_allowed_methods(client):
    response = client.delete("/api/events")

    assert response.status_code == 405
    assert set(response.headers["allow"].split(", ")) == {"GET", "POST"}
