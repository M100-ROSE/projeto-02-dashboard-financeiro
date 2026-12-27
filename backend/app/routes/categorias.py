from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Categoria, Usuario
from ..schemas import CategoriaCriar
from ..serializers import categoria_para_dict
from ..utils import agora_utc

router = APIRouter(prefix="/categorias", tags=["categorias"])


@router.get("", summary="Lista categorias do usuário (filtro opcional ?tipo=receita|despesa)")
def listar_categorias(
    tipo: Literal["receita", "despesa"] | None = Query(None),
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Categoria).where(Categoria.usuario_id == usuario.id)
    if tipo is not None:
        stmt = stmt.where(Categoria.tipo == tipo)
    stmt = stmt.order_by(Categoria.tipo, Categoria.nome)
    itens = db.scalars(stmt).all()
    return {"itens": [categoria_para_dict(c) for c in itens], "total": len(itens)}


@router.post("", status_code=201, summary="Cria uma categoria")
def criar_categoria(
    dados: CategoriaCriar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    duplicada = db.scalar(
        select(Categoria).where(
            Categoria.usuario_id == usuario.id,
            Categoria.nome == dados.nome,
            Categoria.tipo == dados.tipo,
        )
    )
    if duplicada is not None:
        raise ErroAPI(409, f"Já existe uma categoria '{dados.nome}' do tipo '{dados.tipo}'", codigo="categoria_duplicada")

    categoria = Categoria(
        usuario_id=usuario.id,
        nome=dados.nome,
        tipo=dados.tipo,
        cor=dados.cor,
        criado_em=agora_utc(),
    )
    db.add(categoria)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ErroAPI(409, f"Já existe uma categoria '{dados.nome}' do tipo '{dados.tipo}'", codigo="categoria_duplicada") from None
    db.refresh(categoria)
    return categoria_para_dict(categoria)
