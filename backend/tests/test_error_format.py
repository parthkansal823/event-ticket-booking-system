def test_unknown_path_uses_standard_error_format(client):
    response = client.get("/api/no-such-path")

    assert response.status_code == 404
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "NOT_FOUND"}}
