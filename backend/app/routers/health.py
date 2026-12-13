from fastapi import APIRouter

# Public and without a database session, so keep-alive pings stay cheap (NFR-OPS-01).
router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
