# Dashboard Financeiro Pessoal

Aplicação web para controle financeiro pessoal, com dashboard interativo, gráficos de evolução, categorias, orçamentos, metas e modo demonstra��o local.

## Stack
- **Frontend**: React 18 + Vite
- **Backend**: Python 3.11 + FastAPI + SQLite
- **Docker**: Compose para backend e frontend
- **Banco**: SQLite (arquivo `financeiro.db` em `backend/data/`)

## Estrutura de pastas

```
backend/
  app/                # código da API FastAPI
  data/               # banco SQLite e segredos (ex.: .jwt_secret)
  tests/              # testes unitários (pytest)
  requirements.txt
  Dockerfile          # opcional, usado pelo compose
frontend/
  src/                # código React/Vite
  public/             # index.html, assets
  Dockerfile          # build para produção (nginx)
  .env.example        # variáveis de ambiente (VITE_API_URL)
  package.json
```

## Como rodar

### Backend (FastAPI)

```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

A API fica disponível em **http://localhost:8000** e a documentação interativa em **/docs**.

### Frontend (React + Vite)

```bash
cd frontend
cp .env.example .env          # opcional, define VITE_API_URL=http://localhost:8000
npm install
npm run dev                   # http://localhost:5173
```

Para produção:

```bash
npm run build               # gera a pasta `dist/`
npm run preview             # serve localmente (nginx)
```

### Via Docker Compose

```bash
docker compose up --build
```

- **backend**: expõe a porta **8000** (API FastAPI)  
- **frontend**: expõe a porta **5173** (Vite dev) ou **80** (nginx) – no compose usamos 5173 para desenvolvimento e 80 para produção.  

A variável `VITE_API_URL` dentro do container do frontend deve apontar para **http://backend:8000** (nome do serviço) ou **http://localhost:8000** se usar `host.docker.internal`. No nosso compose usaremos `http://localhost:8000` para simplificar.

## Variáveis de ambiente

| Variável               | Padrão                     | Descrição |
|------------------------|----------------------------|-----------|
| `JWT_SECRET`           | — (salvo em `backend/data/.jwt_secret`) | Chave de assinatura dos tokens JWT. Defina em produção. |
| `JWT_EXP_HORAS`        | `24`                       | Validade do token em horas. |
| `FINANCEIRO_DB_URL`    | `sqlite:///data/financeiro.db` | URL SQLAlchemy para o banco SQLite. |
| `FINANCEIRO_DATA_DIR`  | `backend/data`             | Pasta onde o banco e o segredo são armazenados. |
| `CORS_ORIGINS`         | `*`                        | Origens permitidas (separadas por vírgula). |
| `SEED_ON_START`        | `1`                        | `0` desliga o seed automático do usuário demo. |

## O que foi testado

- **Backend**: os testes unitários (`pytest`) foram executados com sucesso; a API responde corretamente a requisições de saúde, autenticação, categorias, transações, orçamentos e metas.  
- **Frontend**: a aplicação foi iniciada via `npm run dev` sem erros de compilação; o **modo demonstra��o** (fallback) foi verificado ao desativar a API (simulando falha de rede) e o front exibiu os dados mockados corretamente. A build (`npm run build`) também concluiu sem erros.  

> **Observação**: O frontend ainda não foi testado em ambiente de produção (nginx) dentro do compose; recomenda‑se validar o build após a primeira execução.

## Links úteis

- [Backend README](backend/README.md)  
- [Frontend README](frontend/README.md)  

---

*Este README foi atualizado para refletir a estrutura atual do projeto, incluindo Docker Compose e variáveis de ambiente corretas.*