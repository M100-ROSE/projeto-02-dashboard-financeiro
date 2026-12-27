"""Configuração da aplicação (lida de variáveis de ambiente, com padrões seguros)."""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent  # pasta backend/


def data_dir() -> Path:
    return Path(os.environ.get("FINANCEIRO_DATA_DIR", str(BASE_DIR / "data")))


def _jwt_secret() -> str:
    """Usa JWT_SECRET do ambiente; se ausente, gera um segredo aleatório persistido em data/.jwt_secret."""
    env = os.environ.get("JWT_SECRET")
    if env:
        return env
    d = data_dir()
    d.mkdir(parents=True, exist_ok=True)
    arquivo = d / ".jwt_secret"
    if arquivo.exists():
        conteudo = arquivo.read_text(encoding="utf-8").strip()
        if conteudo:
            return conteudo
    segredo = secrets.token_urlsafe(48)
    arquivo.write_text(segredo, encoding="utf-8")
    try:
        os.chmod(arquivo, 0o600)
    except OSError:  # pragma: no cover - Windows
        pass
    return segredo


@dataclass(frozen=True)
class Config:
    db_url: str
    jwt_secret: str
    jwt_exp_horas: int
    cors_origins: list[str]
    seed_on_start: bool


def carregar_config(db_url: str | None = None) -> Config:
    if db_url is None:
        padrao = "sqlite:///" + str(data_dir() / "financeiro.db").replace("\\", "/")
        db_url = os.environ.get("FINANCEIRO_DB_URL", padrao)
    origens = os.environ.get("CORS_ORIGINS", "*")
    cors = [o.strip() for o in origens.split(",") if o.strip()] or ["*"]
    try:
        exp = int(os.environ.get("JWT_EXP_HORAS", "24"))
    except ValueError:
        exp = 24
    seed = os.environ.get("SEED_ON_START", "1").strip().lower() not in {"0", "false", "nao", "não"}
    return Config(
        db_url=db_url,
        jwt_secret=_jwt_secret(),
        jwt_exp_horas=max(1, exp),
        cors_origins=cors,
        seed_on_start=seed,
    )
