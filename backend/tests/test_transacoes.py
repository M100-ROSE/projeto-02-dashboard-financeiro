from __future__ import annotations

from conftest import categoria_por_nome


def _criar_despesa(client, headers, categoria_id, valor="150.50", data="2026-03-10", descricao="Mercado"):
    return client.post(
        "/api/transacoes",
        headers=headers,
        json={
            "descricao": descricao,
            "valor": valor,
            "tipo": "despesa",
            "categoriaId": categoria_id,
            "data": data,
        },
    )


def test_criar_transacao_com_decimal_e_com_centavos(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    salario = categoria_por_nome(client, headers, "Salário")

    resp = _criar_despesa(client, headers, alimentacao["id"], valor="150.50")
    assert resp.status_code == 201, resp.text
    t = resp.json()
    assert t["valor"] == 150.5
    assert t["valorCentavos"] == 15050
    assert t["categoriaNome"] == "Alimentação"
    assert t["cor"] == alimentacao["cor"]
    assert t["pago"] is True
    assert t["data"] == "2026-03-10"

    resp = client.post(
        "/api/transacoes",
        headers=headers,
        json={
            "descricao": "Salário de março",
            "valorCentavos": 450000,
            "tipo": "receita",
            "categoriaId": salario["id"],
            "data": "2026-03-05",
            "pago": False,
        },
    )
    assert resp.status_code == 201
    r = resp.json()
    assert r["valor"] == 4500.0
    assert r["valorCentavos"] == 450000
    assert r["pago"] is False


def test_validacoes_de_transacao(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    salario = categoria_por_nome(client, headers, "Salário")
    base = {"descricao": "Teste", "tipo": "despesa", "categoriaId": alimentacao["id"], "data": "2026-03-10"}

    # sem valor
    assert client.post("/api/transacoes", headers=headers, json=base).status_code == 422
    # os dois valores ao mesmo tempo
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "valorCentavos": 1000}).status_code == 422
    # valor negativo / zero
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": -5}).status_code == 422
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": 0}).status_code == 422
    # tipo inválido
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "tipo": "transferencia"}).status_code == 422
    # data inválida
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "data": "10/03/2026"}).status_code == 422
    # descrição vazia
    assert client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "descricao": "   "}).status_code == 422
    # categoria de receita usada em despesa
    resp = client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "categoriaId": salario["id"]})
    assert resp.status_code == 400
    assert resp.json()["codigo"] == "categoria_tipo_incompativel"
    # categoria inexistente
    resp = client.post("/api/transacoes", headers=headers, json={**base, "valor": 10, "categoriaId": 99999})
    assert resp.status_code == 404
    # sem autenticação
    assert client.post("/api/transacoes", json={**base, "valor": 10}).status_code == 401


def test_listagem_filtros_e_totais(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    transporte = categoria_por_nome(client, headers, "Transporte")
    salario = categoria_por_nome(client, headers, "Salário")

    _criar_despesa(client, headers, alimentacao["id"], valor="100.00", data="2026-03-10")
    _criar_despesa(client, headers, alimentacao["id"], valor="50.25", data="2026-03-20")
    _criar_despesa(client, headers, transporte["id"], valor="80.00", data="2026-03-15")
    _criar_despesa(client, headers, alimentacao["id"], valor="70.00", data="2026-04-02", descricao="Mercado abril")
    client.post(
        "/api/transacoes",
        headers=headers,
        json={"descricao": "Salário", "valor": 5000, "tipo": "receita", "categoriaId": salario["id"], "data": "2026-03-05"},
    )

    todas = client.get("/api/transacoes", headers=headers).json()
    assert todas["total"] == 5

    marco = client.get("/api/transacoes", params={"mes": "2026-03"}, headers=headers).json()
    assert marco["total"] == 4
    assert marco["totais"] == {
        "receitas": 5000.0,
        "receitasCentavos": 500000,
        "despesas": 230.25,
        "despesasCentavos": 23025,
        "saldo": 4769.75,
        "saldoCentavos": 476975,
    }
    # ordenado por data desc
    assert [i["data"] for i in marco["itens"]] == ["2026-03-20", "2026-03-15", "2026-03-10", "2026-03-05"]

    despesas = client.get("/api/transacoes", params={"mes": "2026-03", "tipo": "despesa"}, headers=headers).json()
    assert despesas["total"] == 3

    por_categoria = client.get(
        "/api/transacoes", params={"mes": "2026-03", "categoriaId": alimentacao["id"]}, headers=headers
    ).json()
    assert por_categoria["total"] == 2
    assert por_categoria["totais"]["despesas"] == 150.25

    assert client.get("/api/transacoes", params={"mes": "2026-13"}, headers=headers).status_code == 422
    assert client.get("/api/transacoes", params={"mes": "marco"}, headers=headers).status_code == 422


def test_obter_atualizar_e_remover_transacao(client, conta, criar_conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    transporte = categoria_por_nome(client, headers, "Transporte")
    criada = _criar_despesa(client, headers, alimentacao["id"], valor="100.00").json()

    outra_conta = criar_conta()
    # isolamento entre usuários
    assert client.get(f"/api/transacoes/{criada['id']}", headers=outra_conta["headers"]).status_code == 404
    assert client.put(f"/api/transacoes/{criada['id']}", headers=outra_conta["headers"], json={"descricao": "hack"}).status_code == 404
    assert client.delete(f"/api/transacoes/{criada['id']}", headers=outra_conta["headers"]).status_code == 404

    detalhe = client.get(f"/api/transacoes/{criada['id']}", headers=headers)
    assert detalhe.status_code == 200
    assert detalhe.json()["descricao"] == "Mercado"

    # atualização parcial
    resp = client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={"valor": 200.75, "pago": False})
    assert resp.status_code == 200
    atualizada = resp.json()
    assert atualizada["valorCentavos"] == 20075
    assert atualizada["pago"] is False
    assert atualizada["descricao"] == "Mercado"
    assert atualizada["categoriaId"] == alimentacao["id"]

    # trocar categoria (mesmo tipo) e depois o tipo com categoria compatível
    resp = client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={"categoriaId": transporte["id"]})
    assert resp.status_code == 200
    assert resp.json()["categoriaNome"] == "Transporte"

    resp = client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={"tipo": "receita"})
    assert resp.status_code == 400  # Transporte é despesa

    salario = categoria_por_nome(client, headers, "Salário")
    resp = client.put(
        f"/api/transacoes/{criada['id']}",
        headers=headers,
        json={"tipo": "receita", "categoriaId": salario["id"], "data": "2026-05-01"},
    )
    assert resp.status_code == 200
    final = resp.json()
    assert final["tipo"] == "receita"
    assert final["categoriaNome"] == "Salário"
    assert final["data"] == "2026-05-01"

    # payload vazio e valores inválidos
    assert client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={}).status_code == 422
    assert client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={"valor": -1}).status_code == 422
    assert client.put(f"/api/transacoes/{criada['id']}", headers=headers, json={"descricao": None}).status_code == 422

    # remoção
    resp = client.delete(f"/api/transacoes/{criada['id']}", headers=headers)
    assert resp.status_code == 204
    assert client.get(f"/api/transacoes/{criada['id']}", headers=headers).status_code == 404
    assert client.delete(f"/api/transacoes/{criada['id']}", headers=headers).status_code == 404


def test_transacao_aceita_data_hora_iso(client, conta):
    headers = conta["headers"]
    alimentacao = categoria_por_nome(client, headers, "Alimentação")
    resp = client.post(
        "/api/transacoes",
        headers=headers,
        json={
            "descricao": "Jantar",
            "valor": "89.9",
            "tipo": "despesa",
            "categoriaId": alimentacao["id"],
            "data": "2026-03-10T20:15:00Z",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["data"] == "2026-03-10"
