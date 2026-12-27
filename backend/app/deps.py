"""Dependências FastAPI: sessão de banco e usuário autenticado via JWT Bearer."""
from __future__ import annotations

from typing import Generator

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .errors import ErroAPI
from .models import Usuario
from .security import TokenInvalido, decodificar_token

esquema_bearer = HTTPBearer(auto_error=False, description="JWT obtido em /api/auth/login ou /api/auth/registrar")


def get_db(request: Request) -> Generator[Session, None, None]:
    db: Session = request.app.state.session_factory()
    try:
        yield db
    finally:
        db.close()


def get_usuario_atual(
    request: Request,
    credenciais: HTTPAuthorizationCredentials | None = Depends(esquema_bearer),
    db: Session = Depends(get_db),
) -> Usuario:
    if credenciais is None or credenciais.scheme.lower() != "bearer" or not credenciais.credentials:
        raise ErroAPI(401, "Token de autenticação ausente. Envie o header Authorization: Bearer <token>", codigo="nao_autenticado")
    try:
        payload = decodificar_token(credenciais.credentials, request.app.state.config.jwt_secret)
    except TokenInvalido as exc:
        raise ErroAPI(401, exc.mensagem, codigo="token_invalido") from None
    try:
        usuario_id = int(payload.get("sub", ""))
    except (TypeError, ValueError):
        raise ErroAPI(401, "Token inválido", codigo="token_invalido") from None
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise ErroAPI(401, "Usuário do token não existe mais", codigo="token_invalido")
    return usuario
