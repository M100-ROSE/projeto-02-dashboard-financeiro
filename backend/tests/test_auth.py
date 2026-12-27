from __future__ import annotations

import time

from app.security import criar_token, decodificar_token, hash_senha, verificar_senha


def test_health(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["status"] == "ok"
    assert corpo["servico"] == "dashboard-financeiro-api"
    assert "hora" in corpo


def test_registrar_retorna_token_e_categorias_padrao(client, criar_conta):
    conta = criar_conta(email="Ana@Exemplo.com")
    assert conta["usuario"]["email"] == "ana@exemplo.com"
    assert conta["usuario"]["nome"] == "Maria Teste"

    resp = client.get("/api/categorias", headers=conta["headers"])
    assert resp.status_code == 200
    itens = resp.json()["itens"]
    assert len(itens) >= 6
    assert {"Salário", "Alimentação", "Transporte"} <= {c["nome"] for c in itens}


def test_registrar_email_duplicado(client, criar_conta):
    conta = criar_conta(email="bia@exemplo.com")
    resp = client.post("/api/auth/registrar", json={"nome": "Outra", "email": "BIA@exemplo.com", "senha": "outraSenha1"})
    assert resp.status_code == 409
    assert resp.json()["erro"]
    assert resp.json()["codigo"] == "email_em_uso"
    assert conta["token"]


def test_registrar_dados_invalidos_retorna_422_json(client):
    resp = client.post("/api/auth/registrar", json={"nome": "X", "email": "nao-e-email", "senha": "123"})
    assert resp.status_code == 422
    corpo = resp.json()
    assert "erro" in corpo and "detalhes" in corpo
    campos = {d["campo"] for d in corpo["detalhes"]}
    assert "email" in campos and "senha" in campos and "nome" in campos


def test_login_e_me(client, criar_conta):
    conta = criar_conta(email="carlos@exemplo.com", senha="minhaSenha99")
    resp = client.post("/api/auth/login", json={"email": "CARLOS@exemplo.com", "senha": "minhaSenha99"})
    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["tokenType"] == "Bearer"
    assert corpo["token"]
    assert corpo["usuario"]["email"] == "carlos@exemplo.com"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {corpo['token']}"})
    assert me.status_code == 200
    assert me.json()["id"] == conta["usuario"]["id"]


def test_login_senha_errada_e_email_inexistente(client, criar_conta):
    criar_conta(email="duda@exemplo.com", senha="senhaCerta1")
    resp = client.post("/api/auth/login", json={"email": "duda@exemplo.com", "senha": "senhaErrada"})
    assert resp.status_code == 401
    assert resp.json()["erro"] == "E-mail ou senha inválidos"

    resp = client.post("/api/auth/login", json={"email": "ninguem@exemplo.com", "senha": "qualquer1"})
    assert resp.status_code == 401
    assert resp.json()["erro"] == "E-mail ou senha inválidos"


def test_me_sem_token_e_token_invalido(client, conta):
    resp = client.get("/api/auth/me")
    assert resp.status_code == 401
    assert resp.json()["erro"]

    resp = client.get("/api/auth/me", headers={"Authorization": "Bearer isso.nao.e.jwt"})
    assert resp.status_code == 401

    token = conta["token"]
    adulterado = token[:-2] + ("AA" if not token.endswith("AA") else "BB")
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {adulterado}"})
    assert resp.status_code == 401
    assert resp.json()["codigo"] == "token_invalido"


def test_token_expirado_e_rejeitado(client, conta):
    expirado = criar_token(
        {"sub": str(conta["usuario"]["id"]), "email": conta["email"]},
        "segredo-de-teste-nao-usar-em-producao",
        -10,
    )
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expirado}"})
    assert resp.status_code == 401
    assert "expirado" in resp.json()["erro"].lower()


def test_token_assinado_com_outro_segredo_e_rejeitado(client, conta):
    forjado = criar_token(
        {"sub": str(conta["usuario"]["id"]), "email": conta["email"]},
        "outro-segredo",
        3600,
    )
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {forjado}"})
    assert resp.status_code == 401


def test_roundtrip_jwt_e_hash_de_senha():
    segredo = "segredo-unitario"
    token = criar_token({"sub": "42", "email": "x@y.com"}, segredo, 60)
    payload = decodificar_token(token, segredo)
    assert payload["sub"] == "42"
    assert payload["exp"] - payload["iat"] == 60

    armazenado = hash_senha("abc12345")
    assert armazenado.startswith("pbkdf2_sha256$")
    assert "abc12345" not in armazenado
    assert verificar_senha("abc12345", armazenado)
    assert not verificar_senha("errada", armazenado)
    assert hash_senha("abc12345") != armazenado  # salt aleatório


def test_rota_inexistente_e_metodo_invalido_retornam_json(client):
    resp = client.get("/api/rota-que-nao-existe")
    assert resp.status_code == 404
    assert "erro" in resp.json()

    resp = client.delete("/api/health")
    assert resp.status_code == 405
    assert "erro" in resp.json()

    inicio = time.time()
    assert time.time() - inicio < 1
