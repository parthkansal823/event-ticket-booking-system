from fastapi import APIRouter

# Public and without a database session, so keep-alive pings stay cheap.
router = APIRouter()


# HEAD too: uptime monitors such as UptimeRobot send HEAD, and FastAPI does not add it to GET.
@router.api_route("/health", methods=["GET", "HEAD"])
def health() -> dict[str, str]:
    return {"status": "ok"}
