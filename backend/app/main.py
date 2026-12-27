"""Aplicação FastAPI do Dashboard Financeiro Pessoal.

Execute com:  uvicorn app.main:app --host 0.0.0.0 --port 8000
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import __version__
from .config import Config, carregar_config
from .database import Base, criar_engine, criar_sessionmaker
from .errors import ErroAPI
from .routes import auth, categorias, health, metas, orcamentos, resumo, transacoes
from .services import garantir_seed

logger = logging.getLogger("dashboard_financeiro")

MENSAGENS_HTTP: dict[int, str] = {
    400: "Requisição inválida",
    401: "Não autenticado",
    403: "Acesso negado",
    404: "Recurso não encontrado",
    405: "Método não permitido para esta rota",
    409: "Conflito com o estado atual do recurso",
    415: "Tipo de mídia não suportado",
    422: "Dados inválidos na requisição",
    429: "Muitas requisições; tente novamente em instantes",
    500: "Erro interno do servidor",
}


def _json_erro(status: int, mensagem: str, **extras) -> JSONResponse:
    corpo = {"erro": mensagem}
    corpo.update({k: v for k, v in extras.items() if v is not None})
    return JSONResponse(status_code=status, content=corpo, headers={"Content-Type": "application/json; charset=utf-8"})


def _mensagem_validacao(erro: dict) -> str:
    msg = str(erro.get("msg", "Valor inválido"))
    if msg.startswith("Value error, "):
        msg = msg[len("Value error, "):]
    ctx = erro.get("ctx") or {}
    if "error" in ctx and str(ctx["error"]) not in msg:
        msg = f"{msg} ({ctx['error']})"
    return msg


def create_app(db_url: str | None = None) -> FastAPI:
    config: Config = carregar_config(db_url)
    engine = criar_engine(config.db_url)
    session_factory = criar_sessionmaker(engine)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        Base.metadata.create_all(bind=engine)
        if config.seed_on_start:
            with session_factory() as db:
                garantir_seed(db)
        yield
        engine.dispose()

    app = FastAPI(
        title="Dashboard Financeiro Pessoal API",
        description=(
            "API REST para controle financeiro pessoal: autenticação JWT, transações, categorias, "
            "orçamentos mensais, metas e resumo mensal. Todas as respostas de erro são JSON no formato "
            '{"erro": "mensagem", "detalhes": [...]}.'
        ),
        version=__version__,
        lifespan=lifespan,
    )
    app.state.config = config
    app.state.engine = engine
    app.state.session_factory = session_factory

    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ----------------------------- handlers de erro -----------------------------
    @app.exception_handler(ErroAPI)
    async def _handler_erro_api(_request: Request, exc: ErroAPI):
        corpo = {"erro": exc.mensagem}
        if exc.codigo:
            corpo["codigo"] = exc.codigo
        if exc.detalhes is not None:
            corpo["detalhes"] = exc.detalhes
        return JSONResponse(status_code=exc.status, content=corpo, headers={"Content-Type": "application/json; charset=utf-8"})

    @app.exception_handler(RequestValidationError)
    async def _handler_validacao(_request: Request, exc: RequestValidationError):
        detalhes = []
        for erro in exc.errors():
            local = list(erro.get("loc", []))
            if local and local[0] in {"body", "query", "path", "header", "cookie"}:
                local = local[1:]
            detalhes.append(
                {
                    "campo": ".".join(str(p) for p in local) or "corpo",
                    "mensagem": _mensagem_validacao(erro),
                    "tipo": erro.get("type", "valor_invalido"),
                }
            )
        primeiro = detalhes[0]["mensagem"] if detalhes else MENSAGENS_HTTP[422]
        return _json_erro(422, f"Dados inválidos na requisição: {primeiro}", detalhes=detalhes)

    @app.exception_handler(StarletteHTTPException)
    async def _handler_http(_request: Request, exc: StarletteHTTPException):
        mensagem = MENSAGENS_HTTP.get(exc.status_code)
        if mensagem is None:
            mensagem = str(exc.detail) if exc.detail else "Erro na requisição"
        elif exc.status_code in {404, 405} and exc.detail and isinstance(exc.detail, str) and exc.detail.lower() == "not found":
            mensagem = "Rota não encontrada"
        return _json_erro(exc.status_code, mensagem, codigo=_codigo_http(exc.status_code))

    @app.exception_handler(Exception)
    async def _handler_inesperado(_request: Request, exc: Exception):
        logger.exception("Erro inesperado: %s", exc)
        return _json_erro(500, "Erro interno do servidor. Tente novamente mais tarde.", codigo="erro_interno")

    # --------------------------------- rotas ---------------------------------
    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(categorias.router, prefix="/api")
    app.include_router(transacoes.router, prefix="/api")
    app.include_router(orcamentos.router, prefix="/api")
    app.include_router(metas.router, prefix="/api")
    app.include_router(resumo.router, prefix="/api")

    @app.get("/", include_in_schema=False)
    def raiz() -> dict:
        return {"servico": "dashboard-financeiro-api", "versao": __version__, "docs": "/docs", "health": "/api/health"}

    return app


def _codigo_http(status: int) -> str:
    return {
        400: "requisicao_invalida",
        401: "nao_autenticado",
        403: "acesso_negado",
        404: "nao_encontrado",
        405: "metodo_nao_permitido",
        409: "conflito",
        415: "midia_nao_suportada",
        422: "validacao",
        500: "erro_interno",
    }.get(status, "erro")


app = create_app()

if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=False)
