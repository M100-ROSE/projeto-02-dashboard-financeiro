"""Schemas Pydantic (entrada de dados). Valores monetários: aceite `valor` (reais) OU `valorCentavos`."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, field_validator, model_validator

from .utils import normalizar_cor, parse_data, reais_para_centavos, validar_mes

TipoTransacao = Literal["receita", "despesa"]
DataISO = Annotated[date, BeforeValidator(parse_data)]


def _limpar_texto(valor: Any) -> Any:
    return valor.strip() if isinstance(valor, str) else valor


Texto = Annotated[str, BeforeValidator(_limpar_texto)]


class _Base(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------

class UsuarioRegistrar(_Base):
    nome: Texto = Field(min_length=2, max_length=120)
    email: Texto = Field(max_length=254)
    senha: str = Field(min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def _email_valido(cls, v: str) -> str:
        from .utils import REGEX_EMAIL

        v = v.lower()
        if not REGEX_EMAIL.match(v):
            raise ValueError("E-mail inválido")
        return v


class UsuarioLogin(_Base):
    email: Texto = Field(max_length=254)
    senha: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _email_minusculo(cls, v: str) -> str:
        return v.lower()


# ---------------------------------------------------------------------------
# Categorias
# ---------------------------------------------------------------------------

class CategoriaCriar(_Base):
    nome: Texto = Field(min_length=1, max_length=80)
    tipo: TipoTransacao
    cor: Texto = "#64748B"

    @field_validator("cor")
    @classmethod
    def _cor_valida(cls, v: str) -> str:
        return normalizar_cor(v)


# ---------------------------------------------------------------------------
# Transações
# ---------------------------------------------------------------------------

class TransacaoCriar(_Base):
    descricao: Texto = Field(min_length=1, max_length=160)
    valor: Decimal | None = None
    valorCentavos: int | None = Field(default=None, gt=0)
    tipo: TipoTransacao
    categoriaId: int = Field(gt=0)
    data: DataISO
    pago: bool = True

    @field_validator("valor")
    @classmethod
    def _valor_positivo(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("valor deve ser maior que zero")
        return v

    @model_validator(mode="after")
    def _valor_informado(self) -> "TransacaoCriar":
        if (self.valor is None) == (self.valorCentavos is None):
            raise ValueError("Informe exatamente um campo: 'valor' (em reais) ou 'valorCentavos'")
        return self

    def valor_em_centavos(self) -> int:
        if self.valorCentavos is not None:
            return self.valorCentavos
        try:
            return reais_para_centavos(self.valor)
        except ValueError as exc:
            raise ValueError(str(exc)) from None


class TransacaoAtualizar(_Base):
    descricao: Texto | None = Field(default=None, min_length=1, max_length=160)
    valor: Decimal | None = None
    valorCentavos: int | None = Field(default=None, gt=0)
    tipo: TipoTransacao | None = None
    categoriaId: int | None = Field(default=None, gt=0)
    data: DataISO | None = None
    pago: bool | None = None

    @field_validator("valor")
    @classmethod
    def _valor_positivo(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("valor deve ser maior que zero")
        return v

    @model_validator(mode="after")
    def _validacoes(self) -> "TransacaoAtualizar":
        if self.valor is not None and self.valorCentavos is not None:
            raise ValueError("Informe apenas um campo: 'valor' ou 'valorCentavos'")
        if not self.model_fields_set:
            raise ValueError("Informe ao menos um campo para atualizar")
        if "valor" in self.model_fields_set and self.valor is None and self.valorCentavos is None:
            raise ValueError("valor não pode ser nulo")
        return self

    def valor_em_centavos(self) -> int | None:
        if self.valorCentavos is not None:
            return self.valorCentavos
        if self.valor is not None:
            try:
                return reais_para_centavos(self.valor)
            except ValueError as exc:
                raise ValueError(str(exc)) from None
        return None


# ---------------------------------------------------------------------------
# Orçamentos
# ---------------------------------------------------------------------------

class OrcamentoCriar(_Base):
    categoriaId: int = Field(gt=0)
    mes: str
    limite: Decimal | None = None
    limiteCentavos: int | None = Field(default=None, gt=0)

    @field_validator("mes")
    @classmethod
    def _mes_valido(cls, v: str) -> str:
        return validar_mes(v)

    @field_validator("limite")
    @classmethod
    def _limite_positivo(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("limite deve ser maior que zero")
        return v

    @model_validator(mode="after")
    def _limite_informado(self) -> "OrcamentoCriar":
        if (self.limite is None) == (self.limiteCentavos is None):
            raise ValueError("Informe exatamente um campo: 'limite' (em reais) ou 'limiteCentavos'")
        return self

    def limite_em_centavos(self) -> int:
        if self.limiteCentavos is not None:
            return self.limiteCentavos
        try:
            return reais_para_centavos(self.limite)
        except ValueError as exc:
            raise ValueError(str(exc)) from None


# ---------------------------------------------------------------------------
# Metas
# ---------------------------------------------------------------------------

class MetaCriar(_Base):
    titulo: Texto = Field(min_length=1, max_length=120)
    valorAlvo: Decimal | None = None
    valorAlvoCentavos: int | None = Field(default=None, gt=0)
    valorGuardado: Decimal = Decimal("0")
    valorGuardadoCentavos: int | None = Field(default=None, ge=0)
    prazo: DataISO | None = None

    @field_validator("valorAlvo")
    @classmethod
    def _alvo_positivo(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("valorAlvo deve ser maior que zero")
        return v

    @field_validator("valorGuardado")
    @classmethod
    def _guardado_nao_negativo(cls, v: Decimal) -> Decimal:
        if v < 0:
            raise ValueError("valorGuardado não pode ser negativo")
        return v

    @model_validator(mode="after")
    def _valores(self) -> "MetaCriar":
        if (self.valorAlvo is None) == (self.valorAlvoCentavos is None):
            raise ValueError("Informe exatamente um campo: 'valorAlvo' (em reais) ou 'valorAlvoCentavos'")
        return self

    def alvo_em_centavos(self) -> int:
        if self.valorAlvoCentavos is not None:
            return self.valorAlvoCentavos
        try:
            return reais_para_centavos(self.valorAlvo)
        except ValueError as exc:
            raise ValueError(str(exc)) from None

    def guardado_em_centavos(self) -> int:
        if self.valorGuardadoCentavos is not None:
            return self.valorGuardadoCentavos
        try:
            return reais_para_centavos(self.valorGuardado)
        except ValueError as exc:
            raise ValueError(str(exc)) from None


class DepositoCriar(_Base):
    valor: Decimal | None = None
    valorCentavos: int | None = Field(default=None, gt=0)

    @field_validator("valor")
    @classmethod
    def _valor_positivo(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("valor deve ser maior que zero")
        return v

    @model_validator(mode="after")
    def _valor_informado(self) -> "DepositoCriar":
        if (self.valor is None) == (self.valorCentavos is None):
            raise ValueError("Informe exatamente um campo: 'valor' (em reais) ou 'valorCentavos'")
        return self

    def valor_em_centavos(self) -> int:
        if self.valorCentavos is not None:
            return self.valorCentavos
        try:
            return reais_para_centavos(self.valor)
        except ValueError as exc:
            raise ValueError(str(exc)) from None
