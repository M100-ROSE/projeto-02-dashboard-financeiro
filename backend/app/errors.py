"""Erros padronizados da API (sempre JSON: {"erro": "...", "detalhes": [...]} )."""
from __future__ import annotations

from typing import Any


class ErroAPI(Exception):
    """Erro de negócio/validação com status HTTP explícito."""

    def __init__(self, status: int, mensagem: str, detalhes: Any = None, codigo: str | None = None):
        super().__init__(mensagem)
        self.status = status
        self.mensagem = mensagem
        self.detalhes = detalhes
        self.codigo = codigo
