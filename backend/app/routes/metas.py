from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Meta, Usuario
from ..schemas import DepositoCriar, MetaCriar
from ..serializers import meta_para_dict
from ..utils import agora_utc

router = APIRouter(prefix="/metas", tags=["metas"])


def _buscar_meta(db: Session, usuario_id: int, meta_id: int) -> Meta:
    meta = db.get(Meta, meta_id)
    if meta is None or meta.usuario_id != usuario_id:
        raise ErroAPI(404, "Meta não encontrada", codigo="meta_nao_encontrada")
    return meta


@router.get("", summary="Lista as metas do usuário")
def listar_metas(
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    metas = db.scalars(
        select(Meta).where(Meta.usuario_id == usuario.id).order_by(Meta.prazo.is_(None), Meta.prazo, Meta.id)
    ).all()
    return {"itens": [meta_para_dict(m) for m in metas], "total": len(metas)}


@router.post("", status_code=201, summary="Cria uma meta financeira")
def criar_meta(
    dados: MetaCriar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    try:
        alvo = dados.alvo_em_centavos()
        guardado = dados.guardado_em_centavos()
    except ValueError as exc:
        raise ErroAPI(422, str(exc)) from None
    agora = agora_utc()
    meta = Meta(
        usuario_id=usuario.id,
        titulo=dados.titulo,
        valor_alvo_centavos=alvo,
        valor_guardado_centavos=guardado,
        prazo=dados.prazo,
        criado_em=agora,
        atualizado_em=agora,
    )
    db.add(meta)
    db.commit()
    db.refresh(meta)
    return meta_para_dict(meta)


@router.get("/{meta_id}", summary="Detalha uma meta")
def obter_meta(
    meta_id: int,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    return meta_para_dict(_buscar_meta(db, usuario.id, meta_id))


@router.post("/{meta_id}/deposito", summary="Registra um depósito (aportes) na meta")
def depositar(
    meta_id: int,
    dados: DepositoCriar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    meta = _buscar_meta(db, usuario.id, meta_id)
    try:
        valor = dados.valor_em_centavos()
    except ValueError as exc:
        raise ErroAPI(422, str(exc)) from None
    if valor <= 0:
        raise ErroAPI(422, "valor do depósito deve ser maior que zero")

    meta.valor_guardado_centavos += valor
    meta.atualizado_em = agora_utc()
    db.commit()
    db.refresh(meta)
    resposta = meta_para_dict(meta)
    resposta["deposito"] = {"valor": round(valor / 100, 2), "valorCentavos": valor}
    return resposta
