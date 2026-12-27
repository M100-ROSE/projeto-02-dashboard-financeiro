from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Orcamento, Usuario
from ..schemas import OrcamentoCriar
from ..serializers import orcamento_para_dict
from ..services import buscar_categoria_do_usuario, gastos_despesa_por_categoria
from ..utils import agora_utc, centavos_para_reais, intervalo_do_mes, mes_atual, validar_mes

router = APIRouter(prefix="/orcamentos", tags=["orcamentos"])


def _resolver_mes(mes: str | None) -> str:
    if mes is None:
        return mes_atual()
    try:
        return validar_mes(mes)
    except ValueError as exc:
        raise ErroAPI(422, str(exc)) from None


def _orcamento_com_gastos(orcamento: Orcamento, gastos_por_categoria: dict[int, int]) -> dict:
    base = orcamento_para_dict(orcamento)
    gasto = gastos_por_categoria.get(orcamento.categoria_id, 0)
    limite = orcamento.limite_centavos
    percentual = round((gasto / limite * 100), 2) if limite else 0.0
    restante = limite - gasto
    return {
        **base,
        "gasto": centavos_para_reais(gasto),
        "gastoCentavos": gasto,
        "restante": centavos_para_reais(restante),
        "restanteCentavos": restante,
        "percentual": percentual,
        "excedido": gasto > limite,
    }


def _carregar_orcamentos(db: Session, usuario_id: int, mes: str) -> list[Orcamento]:
    return list(
        db.scalars(
            select(Orcamento)
            .where(Orcamento.usuario_id == usuario_id, Orcamento.mes == mes)
            .options(joinedload(Orcamento.categoria))
            .order_by(Orcamento.id)
        )
        .unique()
        .all()
    )


@router.get("", summary="Lista orçamentos do usuário (filtro opcional ?mes=AAAA-MM)")
def listar_orcamentos(
    mes: str | None = Query(None, description="AAAA-MM; se omitido, retorna todos os orçamentos"),
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(Orcamento)
        .where(Orcamento.usuario_id == usuario.id)
        .options(joinedload(Orcamento.categoria))
        .order_by(Orcamento.mes.desc(), Orcamento.id)
    )
    if mes is not None:
        try:
            mes_normalizado = validar_mes(mes)
        except ValueError as exc:
            raise ErroAPI(422, str(exc)) from None
        stmt = stmt.where(Orcamento.mes == mes_normalizado)
    orcamentos = list(db.scalars(stmt).unique().all())

    cache_gastos: dict[str, dict[int, int]] = {}
    itens = []
    for orcamento in orcamentos:
        if orcamento.mes not in cache_gastos:
            inicio, fim = intervalo_do_mes(orcamento.mes)
            cache_gastos[orcamento.mes] = {
                g["categoriaId"]: g["totalCentavos"]
                for g in gastos_despesa_por_categoria(db, usuario.id, inicio, fim)
            }
        itens.append(_orcamento_com_gastos(orcamento, cache_gastos[orcamento.mes]))
    return {"itens": itens, "total": len(itens)}


@router.post("", status_code=201, summary="Cria um orçamento mensal para uma categoria de despesa")
def criar_orcamento(
    dados: OrcamentoCriar,
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    categoria = buscar_categoria_do_usuario(db, usuario.id, dados.categoriaId)
    if categoria.tipo != "despesa":
        raise ErroAPI(
            400,
            "Orçamentos só podem ser definidos para categorias de despesa",
            codigo="categoria_tipo_incompativel",
        )
    try:
        limite_centavos = dados.limite_em_centavos()
    except ValueError as exc:
        raise ErroAPI(422, str(exc)) from None

    existente = db.scalar(
        select(Orcamento).where(
            Orcamento.usuario_id == usuario.id,
            Orcamento.categoria_id == categoria.id,
            Orcamento.mes == dados.mes,
        )
    )
    if existente is not None:
        raise ErroAPI(
            409,
            f"Já existe orçamento para a categoria '{categoria.nome}' em {dados.mes}",
            codigo="orcamento_duplicado",
        )

    agora = agora_utc()
    orcamento = Orcamento(
        usuario_id=usuario.id,
        categoria_id=categoria.id,
        mes=dados.mes,
        limite_centavos=limite_centavos,
        criado_em=agora,
        atualizado_em=agora,
    )
    db.add(orcamento)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ErroAPI(409, "Já existe orçamento para esta categoria neste mês", codigo="orcamento_duplicado") from None
    db.refresh(orcamento)
    orcamento.categoria = categoria

    inicio, fim = intervalo_do_mes(dados.mes)
    gastos = {g["categoriaId"]: g["totalCentavos"] for g in gastos_despesa_por_categoria(db, usuario.id, inicio, fim)}
    return _orcamento_com_gastos(orcamento, gastos)


@router.get("/resumo", summary="Resumo de orçamentos do mês: gasto x limite, percentual e se excedeu")
def resumo_orcamentos(
    request: Request,
    mes: str | None = Query(None, description="AAAA-MM; padrão = mês atual"),
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    mes_ref = _resolver_mes(mes)
    inicio, fim = intervalo_do_mes(mes_ref)
    gastos_lista = gastos_despesa_por_categoria(db, usuario.id, inicio, fim)
    gastos_por_categoria = {g["categoriaId"]: g["totalCentavos"] for g in gastos_lista}

    orcamentos = _carregar_orcamentos(db, usuario.id, mes_ref)
    itens = [_orcamento_com_gastos(o, gastos_por_categoria) for o in orcamentos]

    limite_total = sum(i["limiteCentavos"] for i in itens)
    gasto_total = sum(i["gastoCentavos"] for i in itens)
    categorias_orcadas = {i["categoriaId"] for i in itens}
    gasto_sem_orcamento = sum(
        g["totalCentavos"] for g in gastos_lista if g["categoriaId"] not in categorias_orcadas
    )

    return {
        "mes": mes_ref,
        "itens": itens,
        "totais": {
            "limite": centavos_para_reais(limite_total),
            "limiteCentavos": limite_total,
            "gasto": centavos_para_reais(gasto_total),
            "gastoCentavos": gasto_total,
            "restante": centavos_para_reais(limite_total - gasto_total),
            "restanteCentavos": limite_total - gasto_total,
            "percentual": round(gasto_total / limite_total * 100, 2) if limite_total else 0.0,
            "gastoForaDoOrcamento": centavos_para_reais(gasto_sem_orcamento),
            "gastoForaDoOrcamentoCentavos": gasto_sem_orcamento,
            "quantidadeOrcamentos": len(itens),
            "quantidadeExcedidos": sum(1 for i in itens if i["excedido"]),
        },
    }
