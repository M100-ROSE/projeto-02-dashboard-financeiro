from __future__ import annotations

from fastapi import APIRouter

from .. import __version__
from ..utils import iso_utc, agora_utc

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "servico": "dashboard-financeiro-api",
        "versao": __version__,
        "hora": iso_utc(agora_utc()),
    }
