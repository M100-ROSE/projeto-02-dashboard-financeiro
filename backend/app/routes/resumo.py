from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Usuario
from ..services import gastos_despesa_por_categoria, totais_do_periodo
from ..utils import centavos_para_reais, deslocar_mes, intervalo_do_mes, mes_atual, validar_mes

router = APIRouter(tags=["resumo"])


@router.get("/resumo", summary="Resumo do mês: receitas, despesas, saldo, gastos por categoria e evolução (6 meses)")
def resumo(
    mes: str | None = Query(None, description="AAAA-MM; padrão = mês atual"),
    usuario: Usuario = Depends(get_usuario_atual),
    db: Session = Depends(get_db),
) -> dict:
    if mes is None:
        mes_ref = mes_atual()
    else:
        try:
            mes_ref = validar_mes(mes)
        except ValueError as exc:
            raise ErroAPI(422, str(exc)) from None

    inicio, fim = intervalo_do_mes(mes_ref)
    receitas, despesas = totais_do_periodo(db, usuario.id, inicio, fim)
    saldo = receitas - despesas

    gastos_brutos = gastos_despesa_por_categoria(db, usuario.id, inicio, fim)
    gastos_por_categoria = [
        {
            **g,
            "total": centavos_para_reais(g["totalCentavos"]),
            "percentual": round(g["totalCentavos"] / despesas * 100, 2) if despesas else 0.0,
        }
        for g in gastos_brutos
    ]

    evolucao = []
    for delta in range(-5, 1):
        m = deslocar_mes(mes_ref, delta)
        ini_m, fim_m = intervalo_do_mes(m)
        r, d = totais_do_periodo(db, usuario.id, ini_m, fim_m)
        evolucao.append(
            {
                "mes": m,
                "receitas": centavos_para_reais(r),
                "receitasCentavos": r,
                "despesas": centavos_para_reais(d),
                "despesasCentavos": d,
                "saldo": centavos_para_reais(r - d),
                "saldoCentavos": r - d,
            }
        )

    return {
        "mes": mes_ref,
        "receitas": centavos_para_reais(receitas),
        "receitasCentavos": receitas,
        "despesas": centavos_para_reais(despesas),
        "despesasCentavos": despesas,
        "saldo": centavos_para_reais(saldo),
        "saldoCentavos": saldo,
        "taxaPoupanca": round(saldo / receitas * 100, 2) if receitas else 0.0,
        "gastosPorCategoria": gastos_por_categoria,
        "evolucao": evolucao,
    }
