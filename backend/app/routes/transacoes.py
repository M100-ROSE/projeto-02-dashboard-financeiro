from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Transacao, Usuario
from ..schemas import TransacaoAtualizar, TransacaoCriar
from ..serializers import transacao_para_dict
from ..services import buscar_transacao_do_usuario, validar_categoria_para_tipo
from ..utils import agora_utc, centavos_para_reais, intervalo_do_mes, validar_mes

router = APIRouter(prefix="/transacoes", tags=["transacoes"])


def _totais(itens: list[Transacao]) -> dict:
    receitas = sum(t.valor_centavos for t in itens if t.tipo == "receita")
    despesas = sum(t.valor_centavos for t in itens if t.tipo == "despesa")
    saldo = receitas - despesas
    return {
        "receitas": centavos_para_reais(receitas),
        "receitasCentavos": receitas,
        "despesas": centavos_para_reais(despesas),
        "despesasCentavos": despesas,
        "saldo": centavos_para_reais(saldo),
        "saldoCentavos": saldo,
    }


def _centavos_ou_erro(funcao) -> int:
    try:
        return funcao()
    except ValueError as exc:
        raise ErroAPI(422, str(exc)) from None


@router.get("", summary="Lista transações do usuário com filtros ?mes=AAAA-MM&tipo=&categoriaId=&pago=")
def listar_transacoes(
    mes: str | None = Query(None, description="Filtra por mês no formato AAAA-MM"),
    tipo: Literal["receita", "despesa"] | None = Query(None),
    categoriaId: int | None = Query(None, gt=0),
    pago: bool | None = Query(None),
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(Transacao)
        .where(Transacao.usuario_id == usuario.id)
        .options(joinedload(Transacao.categoria))
    )
    if mes is not None:
        try:
            mes_normalizado = validar_mes(mes)
        except ValueError as exc:
            raise ErroAPI(422, str(exc)) from None
        inicio, fim = intervalo_do_mes(mes_normalizado)
        stmt = stmt.where(Transacao.data >= inicio, Transacao.data < fim)
    if tipo is not None:
        stmt = stmt.where(Transacao.tipo == tipo)
    if categoriaId is not None:
        stmt = stmt.where(Transacao.categoria_id == categoriaId)
    if pago is not None:
        stmt = stmt.where(Transacao.pago == (1 if pago else 0))
    stmt = stmt.order_by(Transacao.data.desc(), Transacao.id.desc())

    itens = list(db.scalars(stmt).unique().all())
    return {
        "itens": [transacao_para_dict(t) for t in itens],
        "total": len(itens),
        "totais": _totais(itens),
    }


@router.post("", status_code=201, summary="Cria uma transação")
def criar_transacao(
    dados: TransacaoCriar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    categoria = validar_categoria_para_tipo(db, usuario.id, dados.categoriaId, dados.tipo)
    valor_centavos = _centavos_ou_erro(dados.valor_em_centavos)
    agora = agora_utc()
    transacao = Transacao(
        usuario_id=usuario.id,
        categoria_id=categoria.id,
        descricao=dados.descricao,
        valor_centavos=valor_centavos,
        tipo=dados.tipo,
        data=dados.data,
        pago=1 if dados.pago else 0,
        criado_em=agora,
        atualizado_em=agora,
    )
    db.add(transacao)
    db.commit()
    db.refresh(transacao)
    transacao.categoria = categoria
    return transacao_para_dict(transacao)


@router.get("/{transacao_id}", summary="Detalha uma transação")
def obter_transacao(
    transacao_id: int,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    transacao = buscar_transacao_do_usuario(db, usuario.id, transacao_id)
    return transacao_para_dict(transacao)


@router.put("/{transacao_id}", summary="Atualiza (parcialmente) uma transação")
def atualizar_transacao(
    transacao_id: int,
    dados: TransacaoAtualizar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    transacao = buscar_transacao_do_usuario(db, usuario.id, transacao_id)
    campos = dados.model_fields_set

    novo_tipo = dados.tipo if "tipo" in campos and dados.tipo is not None else transacao.tipo
    nova_categoria_id = (
        dados.categoriaId if "categoriaId" in campos and dados.categoriaId is not None else transacao.categoria_id
    )
    if "tipo" in campos and dados.tipo is None:
        raise ErroAPI(422, "tipo não pode ser nulo")
    if "categoriaId" in campos and dados.categoriaId is None:
        raise ErroAPI(422, "categoriaId não pode ser nulo")

    categoria = None
    if "tipo" in campos or "categoriaId" in campos:
        categoria = validar_categoria_para_tipo(db, usuario.id, nova_categoria_id, novo_tipo)
        transacao.tipo = novo_tipo
        transacao.categoria_id = nova_categoria_id

    if "valor" in campos or "valorCentavos" in campos:
        valor_centavos = _centavos_ou_erro(dados.valor_em_centavos)
        if valor_centavos is None or valor_centavos <= 0:
            raise ErroAPI(422, "valor deve ser maior que zero")
        transacao.valor_centavos = valor_centavos

    if "descricao" in campos:
        if not dados.descricao:
            raise ErroAPI(422, "descricao não pode ser vazia")
        transacao.descricao = dados.descricao
    if "data" in campos:
        if dados.data is None:
            raise ErroAPI(422, "data não pode ser nula")
        transacao.data = dados.data
    if "pago" in campos:
        if dados.pago is None:
            raise ErroAPI(422, "pago não pode ser nulo")
        transacao.pago = 1 if dados.pago else 0

    transacao.atualizado_em = agora_utc()
    db.commit()
    db.refresh(transacao)
    if categoria is not None:
        transacao.categoria = categoria
    return transacao_para_dict(transacao)


@router.delete("/{transacao_id}", status_code=204, summary="Remove uma transação")
def remover_transacao(
    transacao_id: int,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> Response:
    transacao = buscar_transacao_do_usuario(db, usuario.id, transacao_id)
    db.delete(transacao)
    db.commit()
    return Response(status_code=204)
