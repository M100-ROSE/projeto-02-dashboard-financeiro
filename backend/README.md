# Dashboard Financeiro Pessoal — Backend

API REST em **Python + FastAPI + SQLAlchemy (SQLite)** para controle financeiro pessoal.
Autenticação **JWT HS256** implementada só com a stdlib (`hmac`/`hashlib`) e senhas com **PBKDF2-HMAC-SHA256** (260k iterações + salt aleatório).

- Porta padrão: **8000**
- Documentação interativa: `http://localhost:8000/docs`
- Todos os erros são JSON: `{"erro": "mensagem", "codigo": "...", "detalhes": [...]}` (campos `codigo`/`detalhes` são opcionais)

## Como rodar

```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

O banco SQLite é criado em `backend/data/financeiro.db` na primeira subida. Se não houver nenhum usuário, o **seed** cria o usuário demo (2 meses de transações, orçamentos e 1 meta):

| E-mail | Senha |
| --- | --- |
| `demo@financeiro.app` | `demo1234` |

### Docker

```bash
docker build -t dashboard-financeiro-api .
docker run -p 8000:8000 -v financeiro_data:/app/data dashboard-financeiro-api
```

### Variáveis de ambiente

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `JWT_SECRET` | segredo aleatório salvo em `data/.jwt_secret` | Chave de assinatura dos tokens. **Defina em produção.** |
| `JWT_EXP_HORAS` | `24` | Validade do token em horas |
| `FINANCEIRO_DB_URL` | `sqlite:///data/financeiro.db` | URL SQLAlchemy do banco |
| `FINANCEIRO_DATA_DIR` | `backend/data` | Pasta de dados (banco, segredo) |
| `CORS_ORIGINS` | `*` | Origens permitidas separadas por vírgula |
| `SEED_ON_START` | `1` | `0` desliga o seed automático do usuário demo |

### Testes

```bash
cd backend
python -m pytest -q
```

## Convenções gerais

- **Autenticação**: envie `Authorization: Bearer <token>` nas rotas protegidas (todas, exceto `/api/health`, `/api/auth/registrar` e `/api/auth/login`).
- **Isolamento**: cada usuário só enxerga/altera os próprios dados; recurso de outro usuário responde `404`.
- **Datas**: `data` aceita `AAAA-MM-DD` ou ISO datetime (`2026-03-10T20:15:00Z`, que é reduzido à data). Meses usam `AAAA-MM`.
- **Dinheiro**: a entrada aceita **`valor` em reais (decimal)** *ou* **`valorCentavos` (inteiro)** — exatamente um dos dois. A saída sempre traz os dois: `valor` (float, reais) e `valorCentavos` (int). O mesmo vale para `limite`/`limiteCentavos`, `valorAlvo`/`valorAlvoCentavos`, `valorGuardado`/`valorGuardadoCentavos` (nos depósitos, apenas `valor` ou `valorCentavos`).
- **Validação**: campos extras são rejeitados; erros retornam `422` com `{"erro": "Dados inválidos na requisição: ...", "detalhes": [{"campo", "mensagem", "tipo"}]}`.
- **Status de erro**: `400` regra de negócio (ex.: categoria incompatível com o tipo), `401` sem token/token inválido/credenciais erradas, `404` não encontrado, `409` duplicado, `422` validação, `500` erro interno.

## Autenticação

### `POST /api/auth/registrar` → `201`
```json
{ "nome": "Maria Silva", "email": "maria@exemplo.com", "senha": "minhaSenha123" }
```
Regras: `nome` 2–120 caracteres, `email` válido (normalizado para minúsculas, único → `409`), `senha` 6–128 caracteres. Cria também as categorias padrão do usuário.

Resposta (`201`, mesmo formato do login):
```json
{
  "token": "<jwt>",
  "tokenType": "Bearer",
  "expiraEmSegundos": 86400,
  "expiraEm": "2026-12-28T12:00:00Z",
  "usuario": { "id": 1, "nome": "Maria Silva", "email": "maria@exemplo.com", "criadoEm": "2026-12-27T12:00:00Z" }
}
```

### `POST /api/auth/login` → `200`
```json
{ "email": "maria@exemplo.com", "senha": "minhaSenha123" }
```
Mesma resposta do registro. Credenciais inválidas → `401 {"erro": "E-mail ou senha inválidos", "codigo": "credenciais_invalidas"}`.

### `GET /api/auth/me` → `200`
Retorna `{ "id", "nome", "email", "criadoEm" }`.

## Categorias

Objeto Categoria: `{ "id", "nome", "tipo": "receita"|"despesa", "cor": "#RRGGBB", "criadoEm" }`.

### `GET /api/categorias?tipo=receita|despesa` → `200`
`{ "itens": [Categoria...], "total": n }` (ordenado por tipo, nome). `tipo` é opcional.

### `POST /api/categorias` → `201`
```json
{ "nome": "Pets", "tipo": "despesa", "cor": "#abc" }
```
`cor` é opcional (padrão `#64748B`), aceita `#RGB` ou `#RRGGBB` (normalizada para maiúsculas `#RRGGBB`). Duplicada (mesmo `nome` + `tipo` para o usuário) → `409`.

Categorias criadas no registro: receita — Salário, Freelance, Investimentos, Outras receitas; despesa — Moradia, Alimentação, Transporte, Lazer, Saúde, Educação, Outras despesas.

## Transações

Objeto Transação:
```json
{
  "id": 10, "descricao": "Supermercado", "valor": 150.5, "valorCentavos": 15050,
  "tipo": "despesa", "categoriaId": 3, "categoriaNome": "Alimentação", "cor": "#F97316",
  "data": "2026-03-10", "pago": true, "criadoEm": "...Z", "atualizadoEm": "...Z"
}
```

### `GET /api/transacoes` → `200`
Query params (todos opcionais): `mes=AAAA-MM`, `tipo=receita|despesa`, `categoriaId=<int>`, `pago=true|false`.
Ordenado por `data` desc, `id` desc.
```json
{
  "itens": [Transacao...],
  "total": 4,
  "totais": { "receitas": 5000.0, "receitasCentavos": 500000, "despesas": 230.25, "despesasCentavos": 23025, "saldo": 4769.75, "saldoCentavos": 476975 }
}
```
`totais` considera **todas** as transações do filtro aplicado.

### `POST /api/transacoes` → `201`
```json
{ "descricao": "Supermercado", "valor": 150.5, "tipo": "despesa", "categoriaId": 3, "data": "2026-03-10", "pago": true }
```
- `valor` (> 0, reais) **ou** `valorCentavos` (> 0, int)
- `tipo`: `"receita"` | `"despesa"` (obrigatório)
- `categoriaId`: obrigatório; a categoria precisa pertencer ao usuário (`404`) e ter o **mesmo tipo** da transação (senão `400`, `codigo: "categoria_tipo_incompativel"`)
- `data`: obrigatória (`AAAA-MM-DD` ou ISO datetime)
- `pago`: opcional, padrão `true`

### `GET /api/transacoes/{id}` → `200` | `404`
### `PUT /api/transacoes/{id}` → `200` | `404`
Atualização **parcial**: envie apenas os campos a alterar (`descricao`, `valor`/`valorCentavos`, `tipo`, `categoriaId`, `data`, `pago`). Não pode ser vazio (`422`). Se `tipo` e/ou `categoriaId` mudarem, a compatibilidade tipo×categoria é revalidada (`400` se incompatível).
### `DELETE /api/transacoes/{id}` → `204` (sem corpo) | `404`

## Orçamentos

Objeto Orçamento (com gasto calculado):
```json
{
  "id": 1, "categoriaId": 5, "categoriaNome": "Alimentação", "cor": "#F97316",
  "mes": "2026-12", "limite": 900.0, "limiteCentavos": 90000,
  "gasto": 766.0, "gastoCentavos": 76600, "restante": 134.0, "restanteCentavos": 13400,
  "percentual": 85.11, "excedido": false, "criadoEm": "...Z", "atualizadoEm": "...Z"
}
```
O gasto é a soma das transações de **despesa** da categoria no mês (independente de `pago`).

### `GET /api/orcamentos?mes=AAAA-MM` → `200`
`mes` opcional (sem ele retorna todos os orçamentos). Resposta `{ "itens": [Orcamento...], "total": n }`.

### `POST /api/orcamentos` → `201`
```json
{ "categoriaId": 5, "mes": "2026-12", "limite": 900 }
```
`limite` (reais > 0) ou `limiteCentavos`. A categoria precisa ser de **despesa** (`400` caso contrário). Já existir orçamento para (categoria, mês) → `409`. Retorna o Orçamento com `gasto`/`percentual` já calculados.

### `GET /api/orcamentos/resumo?mes=AAAA-MM` → `200` (padrão: mês atual)
```json
{
  "mes": "2026-12",
  "itens": [Orcamento...],
  "totais": {
    "limite": 1550.0, "limiteCentavos": 155000,
    "gasto": 1300.0, "gastoCentavos": 130000,
    "restante": 250.0, "restanteCentavos": 25000,
    "percentual": 83.87,
    "gastoForaDoOrcamento": 500.0, "gastoForaDoOrcamentoCentavos": 50000,
    "quantidadeOrcamentos": 3, "quantidadeExcedidos": 1
  }
}
```
`totais.gasto` soma apenas os gastos das categorias **com** orçamento no mês; gastos de categorias sem orçamento aparecem em `gastoForaDoOrcamento`.

## Metas

Objeto Meta:
```json
{
  "id": 1, "titulo": "Reserva de emergência",
  "valorAlvo": 10000.0, "valorAlvoCentavos": 1000000,
  "valorGuardado": 2500.0, "valorGuardadoCentavos": 250000,
  "faltando": 7500.0, "faltandoCentavos": 750000,
  "progresso": 25.0, "concluida": false, "prazo": "2027-06-25",
  "criadoEm": "...Z", "atualizadoEm": "...Z"
}
```
`progresso` = `valorGuardado / valorAlvo * 100`; `concluida` = `valorGuardado >= valorAlvo`.

### `GET /api/metas` → `200` → `{ "itens": [Meta...], "total": n }`
### `POST /api/metas` → `201`
```json
{ "titulo": "Viagem", "valorAlvo": 5000, "valorGuardado": 250, "prazo": "2027-12-31" }
```
`valorAlvo` (> 0) ou `valorAlvoCentavos`; `valorGuardado` (≥ 0, padrão 0) ou `valorGuardadoCentavos`; `prazo` opcional (`AAAA-MM-DD`).
### `GET /api/metas/{id}` → `200` | `404`
### `POST /api/metas/{id}/deposito` → `200`
```json
{ "valor": 300 }
```
`valor` (> 0) ou `valorCentavos`. Soma ao `valorGuardado` e retorna a Meta atualizada + `"deposito": { "valor": 300.0, "valorCentavos": 30000 }`.

## Resumo

### `GET /api/resumo?mes=AAAA-MM` → `200` (padrão: mês atual)
```json
{
  "mes": "2026-12",
  "receitas": 5470.5, "receitasCentavos": 547050,
  "despesas": 3339.3, "despesasCentavos": 333930,
  "saldo": 2131.2, "saldoCentavos": 213120,
  "taxaPoupanca": 38.96,
  "gastosPorCategoria": [
    { "categoriaId": 5, "categoriaNome": "Alimentação", "cor": "#F97316", "totalCentavos": 76600, "quantidade": 3, "total": 766.0, "percentual": 22.94 }
  ],
  "evolucao": [
    { "mes": "2026-07", "receitas": 0.0, "receitasCentavos": 0, "despesas": 0.0, "despesasCentavos": 0, "saldo": 0.0, "saldoCentavos": 0 }
  ]
}
```
- `gastosPorCategoria`: apenas despesas do mês, ordenado por total desc; `percentual` = participação no total de despesas do mês.
- `evolucao`: últimos **6 meses** terminando no `mes` pedido (ordem cronológica), incluindo meses sem movimento (zeros).
- `taxaPoupanca` = `saldo / receitas * 100` (0 se não houver receitas).

## Health

### `GET /api/health` → `200`
```json
{ "status": "ok", "servico": "dashboard-financeiro-api", "versao": "1.0.0", "hora": "2026-12-27T03:45:41Z" }
```

## Estrutura

```
backend/
├── app/
│   ├── main.py          # create_app(), CORS, handlers de erro, montagem das rotas
│   ├── config.py        # env vars e segredo JWT
│   ├── database.py      # engine/sessionmaker SQLAlchemy
│   ├── models.py        # Usuario, Categoria, Transacao, Orcamento, Meta
│   ├── schemas.py       # validação de entrada (Pydantic v2)
│   ├── serializers.py   # modelos -> JSON
│   ├── security.py      # JWT HS256 + PBKDF2
│   ├── deps.py          # get_db, get_usuario_atual
│   ├── errors.py        # ErroAPI
│   ├── services.py      # regras compartilhadas + seed demo
│   ├── utils.py         # datas, mês, centavos
│   └── routes/          # health, auth, categorias, transacoes, orcamentos, metas, resumo
├── tests/               # pytest (22 testes)
├── requirements.txt
├── Dockerfile
└── .gitignore
```
