"""Serializadores: modelos ORM -> dicionários JSON (contrato da API)."""
from __future__ import annotations

from .models import Categoria, Meta, Orcamento, Transacao, Usuario
from .utils import centavos_para_reais, iso_utc


def usuario_para_dict(u: Usuario) -> dict:
    return {"id": u.id, "nome": u.nome, "email": u.email, "criadoEm": iso_utc(u.criado_em)}


def categoria_para_dict(c: Categoria) -> dict:
    return {"id": c.id, "nome": c.nome, "tipo": c.tipo, "cor": c.cor, "criadoEm": iso_utc(c.criado_em)}


def transacao_para_dict(t: Transacao) -> dict:
    cat = t.categoria
    return {
        "id": t.id,
        "descricao": t.descricao,
        "valor": centavos_para_reais(t.valor_centavos),
        "valorCentavos": t.valor_centavos,
        "tipo": t.tipo,
        "categoriaId": t.categoria_id,
        "categoriaNome": cat.nome if cat else None,
        "cor": cat.cor if cat else None,
        "data": t.data.isoformat(),
        "pago": bool(t.pago),
        "criadoEm": iso_utc(t.criado_em),
        "atualizadoEm": iso_utc(t.atualizado_em),
    }


def orcamento_para_dict(o: Orcamento) -> dict:
    return {
        "id": o.id,
        "categoriaId": o.categoria_id,
        "categoriaNome": o.categoria.nome if o.categoria else None,
        "cor": o.categoria.cor if o.categoria else None,
        "mes": o.mes,
        "limite": centavos_para_reais(o.limite_centavos),
        "limiteCentavos": o.limite_centavos,
        "criadoEm": iso_utc(o.criado_em),
        "atualizadoEm": iso_utc(o.atualizado_em),
    }


def meta_para_dict(m: Meta, hoje=None) -> dict:
    progresso = (m.valor_guardado_centavos / m.valor_alvo_centavos * 100) if m.valor_alvo_centavos else 0.0
    concluida = m.valor_guardado_centavos >= m.valor_alvo_centavos
    resultado = {
        "id": m.id,
        "titulo": m.titulo,
        "valorAlvo": centavos_para_reais(m.valor_alvo_centavos),
        "valorAlvoCentavos": m.valor_alvo_centavos,
        "valorGuardado": centavos_para_reais(m.valor_guardado_centavos),
        "valorGuardadoCentavos": m.valor_guardado_centavos,
        "faltando": centavos_para_reais(max(0, m.valor_alvo_centavos - m.valor_guardado_centavos)),
        "faltandoCentavos": max(0, m.valor_alvo_centavos - m.valor_guardado_centavos),
        "progresso": round(progresso, 2),
        "concluida": concluida,
        "prazo": m.prazo.isoformat() if m.prazo else None,
        "criadoEm": iso_utc(m.criado_em),
        "atualizadoEm": iso_utc(m.atualizado_em),
    }
    return resultado
