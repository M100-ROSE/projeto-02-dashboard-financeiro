from __future__ import annotations

from conftest import categoria_por_nome


def _despesa(client, headers, categoria_id, valor, data, descricao="Gasto"):
    resp = client.post(
        "/api/transacoes",
        headers=headers,
        json={"descricao": descricao, "valor": valor, "tipo": "despesa", "categoriaId": categoria_id, "data": data},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_categorias_criar_listar_e_duplicar(client, conta):
    headers = conta["headers"]
    resp = client.post("/api/categorias", headers=headers, json={"nome": "Pets", "tipo": "despesa", "cor": "#abc"})
    assert resp.status_code == 201
    cat = resp.json()
    assert cat["cor"] == "#AABBCC"
    assert cat["nome"] == "Pets"

    assert client.post("/api/categorias", headers=headers, json={"nome": "Pets", "tipo": "despesa", "cor": "#000000"}).status_code == 409

    # mesmo nome em outro tipo é permitido
    assert client.post("/api/categorias", headers=headers, json={"nome": "Pets", "tipo": "receita", "cor": "#000000"}).status_code == 201

    # cor inválida
    assert client.post("/api/categorias", headers=headers, json={"nome": "X", "tipo": "despesa", "cor": "vermelho"}).status_code == 422
    # tipo inválido
    assert client.post("/api/categorias", headers=headers, json={"nome": "Y", "tipo": "outro", "cor": "#000000"}).status_code == 422

    so_despesa = client.get("/api/categorias", params={"tipo": "despesa"}, headers=headers).json()
    assert all(c["tipo"] == "despesa" for c in so_despesa["itens"])
    assert any(c["nome"] == "Pets" for c in so_despesa["itens"])


def test_orcamentos_e_resumo(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    transporte = categoria_por_nome(client, headers, "Transporte")
    salario = categoria_por_nome(client, headers, "Salário")

    _despesa(client, headers, alimentacao["id"], "300.00", "2026-03-05")
    _despesa(client, headers, alimentacao["id"], "250.00", "2026-03-18")
    _despesa(client, headers, transporte["id"], "180.00", "2026-03-10")
    _despesa(client, headers, alimentacao["id"], "999.00", "2026-04-01", descricao="Mês seguinte não entra")

    resp = client.post("/api/orcamentos", headers=headers, json={"categoriaId": alimentacao["id"], "mes": "2026-03", "limite": 500})
    assert resp.status_code == 201, resp.text
    orc = resp.json()
    assert orc["limiteCentavos"] == 50000
    assert orc["gastoCentavos"] == 55000
    assert orc["percentual"] == 110.0
    assert orc["excedido"] is True
    assert orc["restanteCentavos"] == -5000

    # duplicado
    resp = client.post("/api/orcamentos", headers=headers, json={"categoriaId": alimentacao["id"], "mes": "2026-03", "limite": 600})
    assert resp.status_code == 409
    # categoria de receita não aceita orçamento
    resp = client.post("/api/orcamentos", headers=headers, json={"categoriaId": salario["id"], "mes": "2026-03", "limite": 100})
    assert resp.status_code == 400
    # limite inválido / mês inválido
    assert client.post("/api/orcamentos", headers=headers, json={"categoriaId": alimentacao["id"], "mes": "2026-03", "limite": 0}).status_code == 422
    assert client.post("/api/orcamentos", headers=headers, json={"categoriaId": alimentacao["id"], "mes": "03-2026", "limite": 10}).status_code == 422

    resp = client.post("/api/orcamentos", headers=headers, json={"categoriaId": transporte["id"], "mes": "2026-03", "limite": 400})
    assert resp.status_code == 201
    assert resp.json()["excedido"] is False
    assert resp.json()["percentual"] == 45.0

    listagem = client.get("/api/orcamentos", params={"mes": "2026-03"}, headers=headers).json()
    assert listagem["total"] == 2

    resumo = client.get("/api/orcamentos/resumo", params={"mes": "2026-03"}, headers=headers).json()
    assert resumo["mes"] == "2026-03"
    assert len(resumo["itens"]) == 2
    por_cat = {i["categoriaId"]: i for i in resumo["itens"]}
    assert por_cat[alimentacao["id"]]["gastoCentavos"] == 55000
    assert por_cat[alimentacao["id"]]["excedido"] is True
    assert por_cat[transporte["id"]]["gastoCentavos"] == 18000
    assert resumo["totais"]["limiteCentavos"] == 90000
    assert resumo["totais"]["gastoCentavos"] == 73000
    assert resumo["totais"]["restanteCentavos"] == 17000
    assert resumo["totais"]["quantidadeExcedidos"] == 1
    # abril não tem orçamento nem gastos
    vazio = client.get("/api/orcamentos/resumo", params={"mes": "2026-04"}, headers=headers).json()
    assert vazio["itens"] == []
    assert vazio["totais"]["gastoCentavos"] == 0
    assert vazio["totais"]["gastoForaDoOrcamentoCentavos"] == 99900


def test_metas_e_depositos(client, conta, criar_conta):
    headers = conta["headers"]
    resp = client.post(
        "/api/metas",
        headers=headers,
        json={"titulo": "Viagem", "valorAlvo": 1000, "valorGuardado": 250, "prazo": "2026-12-31"},
    )
    assert resp.status_code == 201, resp.text
    meta = resp.json()
    assert meta["valorAlvoCentavos"] == 100000
    assert meta["valorGuardadoCentavos"] == 25000
    assert meta["progresso"] == 25.0
    assert meta["concluida"] is False
    assert meta["prazo"] == "2026-12-31"

    resp = client.post(f"/api/metas/{meta['id']}/deposito", headers=headers, json={"valor": 750})
    assert resp.status_code == 200
    atualizada = resp.json()
    assert atualizada["valorGuardadoCentavos"] == 100000
    assert atualizada["concluida"] is True
    assert atualizada["progresso"] == 100.0
    assert atualizada["deposito"] == {"valor": 750.0, "valorCentavos": 75000}

    # depósito inválido
    assert client.post(f"/api/metas/{meta['id']}/deposito", headers=headers, json={"valor": 0}).status_code == 422
    assert client.post(f"/api/metas/{meta['id']}/deposito", headers=headers, json={"valor": -10}).status_code == 422
    assert client.post(f"/api/metas/{meta['id']}/deposito", headers=headers, json={}).status_code == 422

    # meta inválida
    assert client.post("/api/metas", headers=headers, json={"titulo": "X", "valorAlvo": 0}).status_code == 422
    assert client.post("/api/metas", headers=headers, json={"titulo": "X", "valorAlvo": 100, "valorGuardado": -1}).status_code == 422

    # isolamento
    outra = criar_conta()
    assert client.post(f"/api/metas/{meta['id']}/deposito", headers=outra["headers"], json={"valor": 10}).status_code == 404

    listagem = client.get("/api/metas", headers=headers).json()
    assert listagem["total"] == 1
    assert client.get(f"/api/metas/{meta['id']}", headers=headers).json()["titulo"] == "Viagem"


def test_resumo_mensal_e_evolucao(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    transporte = categoria_por_nome(client, headers, "Transporte")
    salario = categoria_por_nome(client, headers, "Salário")

    def receita(valor, data):
        r = client.post(
            "/api/transacoes",
            headers=headers,
            json={"descricao": "Receita", "valor": valor, "tipo": "receita", "categoriaId": salario["id"], "data": data},
        )
        assert r.status_code == 201, r.text

    receita("5000.00", "2026-03-05")
    receita("4000.00", "2026-02-05")
    _despesa(client, headers, alimentacao["id"], "600.00", "2026-03-06")
    _despesa(client, headers, alimentacao["id"], "200.00", "2026-03-15")
    _despesa(client, headers, transporte["id"], "200.00", "2026-03-20")
    _despesa(client, headers, alimentacao["id"], "500.00", "2026-02-10")

    resp = client.get("/api/resumo", params={"mes": "2026-03"}, headers=headers)
    assert resp.status_code == 200
    r = resp.json()
    assert r["mes"] == "2026-03"
    assert r["receitasCentavos"] == 500000
    assert r["despesasCentavos"] == 100000
    assert r["saldoCentavos"] == 400000
    assert r["saldo"] == 4000.0
    assert r["taxaPoupanca"] == 80.0

    gastos = r["gastosPorCategoria"]
    assert len(gastos) == 2
    assert gastos[0]["categoriaNome"] == "Alimentação"
    assert gastos[0]["totalCentavos"] == 80000
    assert gastos[0]["percentual"] == 80.0
    assert gastos[1]["categoriaNome"] == "Transporte"
    assert gastos[1]["percentual"] == 20.0

    evolucao = r["evolucao"]
    assert len(evolucao) == 6
    assert [e["mes"] for e in evolucao] == ["2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03"]
    fev = evolucao[-2]
    assert fev == {
        "mes": "2026-02",
        "receitas": 4000.0,
        "receitasCentavos": 400000,
        "despesas": 500.0,
        "despesasCentavos": 50000,
        "saldo": 3500.0,
        "saldoCentavos": 350000,
    }
    assert evolucao[-1]["saldoCentavos"] == 400000
    assert evolucao[0]["receitasCentavos"] == 0

    # mês inválido
    assert client.get("/api/resumo", params={"mes": "2026-3"}, headers=headers).status_code == 422
    # sem token
    assert client.get("/api/resumo").status_code == 401
