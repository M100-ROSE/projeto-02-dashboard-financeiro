"""Utilidades: datas, mês AAAA-MM, dinheiro em centavos."""
from __future__ import annotations

import re
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any

REGEX_MES = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")
REGEX_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
REGEX_COR = re.compile(r"^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")


def agora_utc() -> datetime:
    """Agora em UTC sem tzinfo (SQLite guarda datetime naive)."""
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def iso_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.replace(microsecond=0).isoformat() + "Z"


def centavos_para_reais(centavos: int) -> float:
    return round(centavos / 100, 2)


def reais_para_centavos(valor: Any) -> int:
    """Converte reais (int/float/str/Decimal) para centavos, arredondando HALF_UP."""
    try:
        dec = Decimal(str(valor).strip()) if not isinstance(valor, Decimal) else valor
    except (InvalidOperation, ValueError):
        raise ValueError("Valor monetário inválido") from None
    if not dec.is_finite():
        raise ValueError("Valor monetário inválido")
    return int((dec * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def validar_mes(mes: str) -> str:
    if not isinstance(mes, str) or not REGEX_MES.match(mes.strip()):
        raise ValueError("Mês inválido; use o formato AAAA-MM")
    return mes.strip()


def mes_atual() -> str:
    hoje = date.today()
    return f"{hoje.year:04d}-{hoje.month:02d}"


def deslocar_mes(mes: str, delta: int) -> str:
    ano, m = map(int, validar_mes(mes).split("-"))
    total = ano * 12 + (m - 1) + delta
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


def intervalo_do_mes(mes: str) -> tuple[date, date]:
    ano, m = map(int, validar_mes(mes).split("-"))
    inicio = date(ano, m, 1)
    fim = date(ano + 1, 1, 1) if m == 12 else date(ano, m + 1, 1)
    return inicio, fim


def parse_data(valor: Any) -> date:
    """Aceita 'AAAA-MM-DD', ISO datetime ('...T...Z') ou date/datetime."""
    if isinstance(valor, datetime):
        return valor.date()
    if isinstance(valor, date):
        return valor
    if isinstance(valor, str):
        texto = valor.strip()
        try:
            return date.fromisoformat(texto)
        except ValueError:
            pass
        try:
            return datetime.fromisoformat(texto.replace("Z", "+00:00")).date()
        except ValueError:
            pass
    raise ValueError("Data inválida; use o formato AAAA-MM-DD")


def normalizar_cor(cor: str) -> str:
    if not isinstance(cor, str) or not REGEX_COR.match(cor.strip()):
        raise ValueError("Cor inválida; use hexadecimal no formato #RRGGBB")
    c = cor.strip().upper()
    if len(c) == 4:  # #RGB -> #RRGGBB
        c = "#" + "".join(ch * 2 for ch in c[1:])
    return c
