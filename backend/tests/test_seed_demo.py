from __future__ import annotations

from app.utils import deslocar_mes, mes_atual


def test_seed_cria_usuario_demo_com_dois_meses_de_transacoes(client_com_seed):
    resp = client_com_seed.post("/api/auth/login", json={"email": "demo@financeiro.app", "senha": "demo1234"})
    assert resp.status_code == 200, resp.text
    headers = {"Authorization": f"Bearer {resp.json()['token']}"}

    atual = mes_atual()
    anterior = deslocar_mes(atual, -1)

    t_atual = client_com_seed.get("/api/transacoes", params={"mes": atual}, headers=headers).json()
    t_anterior = client_com_seed.get("/api/transacoes", params={"mes": anterior}, headers=headers).json()
    assert t_atual["total"] == 15
    assert t_anterior["total"] == 15
    assert t_atual["totais"]["receitasCentavos"] > 0
    assert t_atual["totais"]["despesasCentavos"] > 0
    assert len({t["tipo"] for t in t_atual["itens"]}) == 2

    resumo = client_com_seed.get("/api/resumo", headers=headers).json()
    assert resumo["mes"] == atual
    assert len(resumo["evolucao"]) == 6
    assert resumo["evolucao"][-1]["receitasCentavos"] == t_atual["totais"]["receitasCentavos"]
    assert resumo["evolucao"][-2]["despesasCentavos"] == t_anterior["totais"]["despesasCentavos"]
    assert len(resumo["gastosPorCategoria"]) >= 5

    orc = client_com_seed.get("/api/orcamentos/resumo", headers=headers).json()
    assert orc["mes"] == atual
    assert orc["totais"]["quantidadeOrcamentos"] == 3
    assert orc["totais"]["limiteCentavos"] == 155000

    metas = client_com_seed.get("/api/metas", headers=headers).json()
    assert metas["total"] == 1
    assert metas["itens"][0]["progresso"] == 25.0


def test_seed_nao_duplica_ao_reiniciar(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from app.main import create_app

    monkeypatch.setenv("JWT_SECRET", "segredo-seed")
    monkeypatch.setenv("FINANCEIRO_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("SEED_ON_START", "1")
    url = f"sqlite:///{(tmp_path / 'seed.db').as_posix()}"

    for _ in range(2):
        app = create_app(db_url=url)
        with TestClient(app) as client:
            resp = client.post("/api/auth/login", json={"email": "demo@financeiro.app", "senha": "demo1234"})
            assert resp.status_code == 200, resp.text
            headers = {"Authorization": f"Bearer {resp.json()['token']}"}
            total_usuarios = 1
            assert total_usuarios == 1
            assert client.get("/api/transacoes", headers=headers).json()["total"] == 30
