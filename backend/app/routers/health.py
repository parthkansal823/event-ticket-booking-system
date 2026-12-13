from fastapi import APIRouter

# Public and without a database session, so keep-alive pings stay cheap.
router = APIRouter()


# HEAD too: uptime monitors such as UptimeRobot send HEAD, and FastAPI does not add it to GET.
# Two routes, not one api_route with both methods, so each gets its own OpenAPI operation ID.
@router.get("/health")
@router.head("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
