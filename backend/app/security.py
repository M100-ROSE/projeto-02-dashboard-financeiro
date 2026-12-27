"""Segurança: hash de senha (PBKDF2-HMAC-SHA256) e JWT HS256 implementados só com stdlib."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any

ALGORITMO = "HS256"
ITERACOES_PBKDF2 = 260_000


# ---------------------------------------------------------------------------
# Senhas
# ---------------------------------------------------------------------------

def _b64url_encode(dados: bytes) -> str:
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode("ascii")


def _b64url_decode(texto: str) -> bytes:
    padding = "=" * (-len(texto) % 4)
    return base64.urlsafe_b64decode(texto + padding)


def hash_senha(senha: str) -> str:
    """Formato: pbkdf2_sha256$<iteracoes>$<salt_hex>$<hash_hex>."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt, ITERACOES_PBKDF2)
    return f"pbkdf2_sha256${ITERACOES_PBKDF2}${salt.hex()}${digest.hex()}"


def verificar_senha(senha: str, armazenado: str) -> bool:
    try:
        algoritmo, iteracoes_s, salt_hex, hash_hex = armazenado.split("$")
        if algoritmo != "pbkdf2_sha256":
            return False
        iteracoes = int(iteracoes_s)
        salt = bytes.fromhex(salt_hex)
        esperado = bytes.fromhex(hash_hex)
    except (ValueError, AttributeError):
        return False
    calculado = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt, iteracoes)
    return hmac.compare_digest(calculado, esperado)


# ---------------------------------------------------------------------------
# JWT HS256
# ---------------------------------------------------------------------------

class TokenInvalido(Exception):
    """Token ausente, malformado, expirado ou com assinatura inválida."""

    def __init__(self, mensagem: str = "Token inválido ou expirado"):
        super().__init__(mensagem)
        self.mensagem = mensagem


def _json_b64(obj: dict[str, Any]) -> str:
    return _b64url_encode(json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))


def criar_token(payload: dict[str, Any], segredo: str, expira_em_segundos: int) -> str:
    agora = int(time.time())
    corpo = {**payload, "iat": agora, "exp": agora + expira_em_segundos}
    header = {"alg": ALGORITMO, "typ": "JWT"}
    partes = f"{_json_b64(header)}.{_json_b64(corpo)}"
    assinatura = hmac.new(segredo.encode("utf-8"), partes.encode("ascii"), hashlib.sha256).digest()
    return f"{partes}.{_b64url_encode(assinatura)}"


def decodificar_token(token: str, segredo: str) -> dict[str, Any]:
    try:
        header_b64, payload_b64, assinatura_b64 = token.split(".")
    except (ValueError, AttributeError):
        raise TokenInvalido("Token malformado") from None

    try:
        header = json.loads(_b64url_decode(header_b64))
        payload = json.loads(_b64url_decode(payload_b64))
        assinatura = _b64url_decode(assinatura_b64)
    except (ValueError, json.JSONDecodeError):
        raise TokenInvalido("Token malformado") from None

    if not isinstance(header, dict) or not isinstance(payload, dict):
        raise TokenInvalido("Token malformado")
    if header.get("alg") != ALGORITMO:
        raise TokenInvalido("Algoritmo de assinatura não suportado")

    partes = f"{header_b64}.{payload_b64}".encode("ascii")
    esperada = hmac.new(segredo.encode("utf-8"), partes, hashlib.sha256).digest()
    if not hmac.compare_digest(assinatura, esperada):
        raise TokenInvalido("Assinatura inválida")

    exp = payload.get("exp")
    if not isinstance(exp, (int, float)) or int(exp) < int(time.time()):
        raise TokenInvalido("Token expirado")
    return payload
