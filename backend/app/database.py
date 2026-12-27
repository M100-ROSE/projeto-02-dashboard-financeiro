"""Camada de banco: engine SQLAlchemy + sessão por requisição (SQLite por padrão)."""
from __future__ import annotations

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool


class Base(DeclarativeBase):
    pass


def criar_engine(db_url: str) -> Engine:
    eh_sqlite = db_url.startswith("sqlite")
    kwargs: dict = {"future": True}
    if eh_sqlite:
        kwargs["connect_args"] = {"check_same_thread": False}
        if db_url in {"sqlite://", "sqlite:///:memory:"} or ":memory:" in db_url:
            kwargs["poolclass"] = StaticPool
    engine = create_engine(db_url, **kwargs)

    if eh_sqlite:
        @event.listens_for(engine, "connect")
        def _pragma_fk(dbapi_conn, _registro):  # pragma: no cover - callback
            cursor = dbapi_conn.cursor()
            try:
                cursor.execute("PRAGMA foreign_keys=ON")
            finally:
                cursor.close()

    return engine


def criar_sessionmaker(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)
