"""Modelos ORM (SQLAlchemy 2.x). Valores monetários são armazenados em centavos (inteiro)."""
from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False, unique=True, index=True)
    senha_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    categorias: Mapped[list["Categoria"]] = relationship(back_populates="usuario", cascade="all, delete-orphan")
    transacoes: Mapped[list["Transacao"]] = relationship(back_populates="usuario", cascade="all, delete-orphan")
    orcamentos: Mapped[list["Orcamento"]] = relationship(back_populates="usuario", cascade="all, delete-orphan")
    metas: Mapped[list["Meta"]] = relationship(back_populates="usuario", cascade="all, delete-orphan")


class Categoria(Base):
    __tablename__ = "categorias"
    __table_args__ = (UniqueConstraint("usuario_id", "nome", "tipo", name="uq_categoria_usuario_nome_tipo"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    nome: Mapped[str] = mapped_column(String(80), nullable=False)
    tipo: Mapped[str] = mapped_column(String(10), nullable=False)  # receita | despesa
    cor: Mapped[str] = mapped_column(String(9), nullable=False)  # #RRGGBB
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    usuario: Mapped[Usuario] = relationship(back_populates="categorias")
    transacoes: Mapped[list["Transacao"]] = relationship(back_populates="categoria")
    orcamentos: Mapped[list["Orcamento"]] = relationship(back_populates="categoria", cascade="all, delete-orphan")


class Transacao(Base):
    __tablename__ = "transacoes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    categoria_id: Mapped[int] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), nullable=False, index=True)
    descricao: Mapped[str] = mapped_column(String(160), nullable=False)
    valor_centavos: Mapped[int] = mapped_column(Integer, nullable=False)
    tipo: Mapped[str] = mapped_column(String(10), nullable=False)  # receita | despesa
    data: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    pago: Mapped[bool] = mapped_column(Integer, nullable=False, default=1)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    usuario: Mapped[Usuario] = relationship(back_populates="transacoes")
    categoria: Mapped[Categoria] = relationship(back_populates="transacoes")


class Orcamento(Base):
    __tablename__ = "orcamentos"
    __table_args__ = (UniqueConstraint("usuario_id", "categoria_id", "mes", name="uq_orcamento_usuario_categoria_mes"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    categoria_id: Mapped[int] = mapped_column(ForeignKey("categorias.id", ondelete="CASCADE"), nullable=False, index=True)
    mes: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # AAAA-MM
    limite_centavos: Mapped[int] = mapped_column(Integer, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    usuario: Mapped[Usuario] = relationship(back_populates="orcamentos")
    categoria: Mapped[Categoria] = relationship(back_populates="orcamentos")


class Meta(Base):
    __tablename__ = "metas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    titulo: Mapped[str] = mapped_column(String(120), nullable=False)
    valor_alvo_centavos: Mapped[int] = mapped_column(Integer, nullable=False)
    valor_guardado_centavos: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    prazo: Mapped[date | None] = mapped_column(Date, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    usuario: Mapped[Usuario] = relationship(back_populates="metas")
