REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"


def account(**changes: str) -> dict[str, str]:
    """A valid register request. Pass a field to change or add it."""
    return {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"} | changes


def register(client, **changes: str):
    return client.post(REGISTER_URL, json=account(**changes))


def login(client, **changes: str):
    """Log in with the email and password of account(). Pass a field to change it."""
    details = account()
    body = {"email": details["email"], "password": details["password"]} | changes
    return client.post(LOGIN_URL, json=body)
