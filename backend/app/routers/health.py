from fastapi import APIRouter

# Public and without a database session, so keep-alive pings stay cheap.
router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
