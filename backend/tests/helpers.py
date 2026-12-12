REGISTER_URL = "/api/auth/register"


def account(**changes: str) -> dict[str, str]:
    """A valid register request. Pass a field to change or add it."""
    return {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"} | changes


def register(client, **changes: str):
    return client.post(REGISTER_URL, json=account(**changes))
