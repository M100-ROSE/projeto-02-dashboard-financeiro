from __future__ import annotations

import sys
from pathlib import Path
from typing import Callable

import pytest
from fastapi.testclient import TestClient

RAIZ = Path(__file__).resolve().parents[1]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from app.main import create_app  # noqa: E402


def _montar_app(tmp_path: Path, monkeypatch, seed: bool) -> TestClient:
    monkeypatch.setenv("JWT_SECRET", "segredo-de-teste-nao-usar-em-producao")
    monkeypatch.setenv("FINANCEIRO_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("SEED_ON_START", "1" if seed else "0")
    app = create_app(db_url=f"sqlite:///{(tmp_path / 'teste.db').as_posix()}")
    return app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    app = _montar_app(tmp_path, monkeypatch, seed=False)
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def client_com_seed(tmp_path, monkeypatch):
    app = _montar_app(tmp_path, monkeypatch, seed=True)
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def criar_conta(client: TestClient) -> Callable[..., dict]:
    contador = {"n": 0}

    def _criar(email: str | None = None, senha: str = "senhaSegura123", nome: str = "Maria Teste") -> dict:
        contador["n"] += 1
        email = email or f"maria{contador['n']}@exemplo.com"
        resp = client.post("/api/auth/registrar", json={"nome": nome, "email": email, "senha": senha})
        assert resp.status_code == 201, resp.text
        dados = resp.json()
        return {
            "email": email,
            "senha": senha,
            "token": dados["token"],
            "usuario": dados["usuario"],
            "headers": {"Authorization": f"Bearer {dados['token']}"},
        }

    return _criar


@pytest.fixture()
def conta(criar_conta) -> dict:
    return criar_conta()


def categoria_por_nome(client: TestClient, headers: dict, nome: str, tipo: str | None = None) -> dict:
    resp = client.get("/api/categorias", headers=headers)
    assert resp.status_code == 200
    for cat in resp.json()["itens"]:
        if cat["nome"] == nome and (tipo is None or cat["tipo"] == tipo):
            return cat
    raise AssertionError(f"Categoria {nome!r} não encontrada")
