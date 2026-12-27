from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..deps import get_db, get_usuario_atual
from ..errors import ErroAPI
from ..models import Usuario
from ..schemas import UsuarioLogin, UsuarioRegistrar
from ..security import criar_token, hash_senha, verificar_senha
from ..serializers import usuario_para_dict
from ..services import criar_categorias_padrao
from ..utils import agora_utc, iso_utc

router = APIRouter(prefix="/auth", tags=["auth"])

# Hash "fictício" usado quando o e-mail não existe, para manter o tempo de resposta parecido.
_HASH_FICTICIO = "pbkdf2_sha256$260000$" + "00" * 16 + "$" + "00" * 32


def _resposta_autenticacao(usuario: Usuario, request: Request) -> dict:
    config = request.app.state.config
    expira_segundos = config.jwt_exp_horas * 3600
    token = criar_token(
        {"sub": str(usuario.id), "email": usuario.email, "nome": usuario.nome},
        config.jwt_secret,
        expira_segundos,
    )
    return {
        "token": token,
        "tokenType": "Bearer",
        "expiraEmSegundos": expira_segundos,
        "expiraEm": iso_utc(agora_utc() + timedelta(seconds=expira_segundos)),
        "usuario": usuario_para_dict(usuario),
    }


@router.post("/registrar", status_code=201, summary="Cadastra um novo usuário e já retorna o token JWT")
def registrar(dados: UsuarioRegistrar, request: Request, db: Session = Depends(get_db)) -> dict:
    existente = db.scalar(select(Usuario).where(Usuario.email == dados.email))
    if existente is not None:
        raise ErroAPI(409, "Já existe um usuário cadastrado com este e-mail", codigo="email_em_uso")

    usuario = Usuario(
        nome=dados.nome,
        email=dados.email,
        senha_hash=hash_senha(dados.senha),
        criado_em=agora_utc(),
    )
    db.add(usuario)
    try:
        db.flush()
        criar_categorias_padrao(db, usuario.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ErroAPI(409, "Já existe um usuário cadastrado com este e-mail", codigo="email_em_uso") from None
    db.refresh(usuario)
    return _resposta_autenticacao(usuario, request)


@router.post("/login", summary="Autentica com e-mail e senha e retorna o token JWT")
def login(dados: UsuarioLogin, request: Request, db: Session = Depends(get_db)) -> dict:
    usuario = db.scalar(select(Usuario).where(Usuario.email == dados.email))
    if usuario is None:
        verificar_senha(dados.senha, _HASH_FICTICIO)
        raise ErroAPI(401, "E-mail ou senha inválidos", codigo="credenciais_invalidas")
    if not verificar_senha(dados.senha, usuario.senha_hash):
        raise ErroAPI(401, "E-mail ou senha inválidos", codigo="credenciais_invalidas")
    return _resposta_autenticacao(usuario, request)


@router.get("/me", summary="Dados do usuário autenticado")
def me(usuario: Usuario = Depends(get_usuario_atual)) -> dict:
    return usuario_para_dict(usuario)
