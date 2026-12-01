from __future__ import annotations

from fastapi import APIRouter

from app.api.schemas import AlgorithmCatalog, AlgorithmInfo, InputLimits
from app.engine import list_specs

router = APIRouter(prefix="/api/algorithms", tags=["algorithms"])


@router.get("", response_model=AlgorithmCatalog, summary="List supported algorithms and input limits")
def list_algorithms() -> AlgorithmCatalog:
    return AlgorithmCatalog(
        algorithms=[AlgorithmInfo.from_spec(spec) for spec in list_specs()],
        limits=InputLimits(),
    )
