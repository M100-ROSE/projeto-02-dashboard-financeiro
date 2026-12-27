# Dashboard Financeiro Pessoal — Front-end

Interface em **React 18 + Vite** para controle financeiro pessoal: autenticação JWT, visão geral do mês, evolução dos últimos 6 meses, gastos por categoria, transações com filtros, categorias, orçamentos com barras de progresso e metas com depósito.

## Como rodar

```bash
cd frontend
cp .env.example .env        # opcional — o padrão já aponta para http://localhost:8000
npm install
npm run dev                 # http://localhost:5173
```

Build de produção: `npm run build` (saída em `dist/`) e `npm run preview` para servir localmente.

### Docker

```bash
docker build --build-arg VITE_API_URL=http://localhost:8000 -t dashboard-financeiro-web .
docker run --rm -p 8080:80 dashboard-financeiro-web   # http://localhost:8080
```

> `VITE_API_URL` é embutida no bundle durante o build. O backend precisa liberar CORS para a origem do front.

## Variáveis de ambiente

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000` | URL base da API (sem `/api`). |

## Modo demonstração (fallback local)

Quando a API **não responde** (erro de rede, timeout de 8 s, HTTP 5xx ou 404 de rota ainda não implementada), o front ativa automaticamente o **modo demonstração**:

- um banner amarelo no topo avisa que os dados são fictícios e ficam salvos só no `localStorage` do navegador (chave `df_mock_db_v1`);
- login/registro, transações, categorias, orçamentos, metas e resumo passam a operar sobre esse banco local (com dados de exemplo dos últimos 6 meses);
- erros de negócio reais (400/401/403/409/422) **não** caem no mock — são exibidos ao usuário;
- o botão **Tentar reconectar** recarrega a página para voltar à API real.

Conta de demonstração: `demo@financas.app` / `demo123` (ou clique em **Entrar com a conta demo**).

## Funcionalidades

- **Login / Registro**: validação no cliente, mostrar/ocultar senha, erros da API em `role="alert"`, JWT salvo em `localStorage` (`df_token`, `df_usuario`) e revalidado via `GET /api/auth/me` ao abrir o app.
- **Visão geral**: cards de receitas, despesas, saldo e taxa de poupança; gráfico SVG de barras agrupadas dos últimos 6 meses; rosca SVG de gastos por categoria com legenda; últimas transações. Seletor de mês.
- **Transações**: filtros por mês, tipo e categoria; tabela (vira cartões no mobile); modal de nova/editar transação com validação; exclusão com confirmação inline.
- **Categorias**: criação/edição (nome, tipo, cor) e exclusão (bloqueada pela API/mock quando há transações vinculadas).
- **Orçamentos**: por mês, totais (orçado, gasto, disponível, % de uso) e barras de progresso com estados ok / atenção (≥75%) / excedido (>100%); CRUD em modal.
- **Metas**: progresso por meta, progresso geral, criação, depósito e exclusão.
- **Acessibilidade**: HTML semântico, labels associados, `aria-invalid`/`aria-describedby` nos campos, foco preso no modal, `role="progressbar"`, `role="status"`/`role="alert"`, link "pular para o conteúdo", foco visível e respeito a `prefers-reduced-motion`.
- **Estados**: carregando, erro com "Tentar novamente", vazio com chamada para ação, notificações (toasts).

## Contrato de API assumido

O back-end pode variar nomes de campos (snake_case/camelCase) e envelopar listas (`{ transacoes: [...] }` ou array direto) — a camada `src/api/index.js` normaliza tudo. Contrato esperado:

| Método e rota | Corpo | Resposta usada |
| --- | --- | --- |
| `POST /api/auth/registrar` | `{ nome, email, senha }` | `{ token, usuario: { id, nome, email } }` |
| `POST /api/auth/login` | `{ email, senha }` | `{ token, usuario }` |
| `GET /api/auth/me` | — (Bearer) | `{ id, nome, email }` ou `{ usuario }` |
| `GET /api/transacoes?mes=YYYY-MM&tipo=&categoria_id=` | — | lista de `{ id, descricao, valor, tipo, categoria_id, data }` (`tipo`: `receita`/`despesa`; `data`: `YYYY-MM-DD`) |
| `POST /api/transacoes` | `{ descricao, valor, tipo, categoria_id, data }` | transação criada |
| `PUT /api/transacoes/:id` | idem | transação atualizada |
| `DELETE /api/transacoes/:id` | — | qualquer 2xx |
| `GET /api/categorias` | — | lista de `{ id, nome, tipo, cor }` |
| `POST /api/categorias` / `PUT /api/categorias/:id` / `DELETE /api/categorias/:id` | `{ nome, tipo, cor }` | categoria |
| `GET /api/orcamentos?mes=YYYY-MM` | — | lista de `{ id, categoria_id, limite, mes, gasto? }` (`gasto` opcional: se ausente, o front calcula pelas transações) |
| `GET /api/orcamentos/resumo?mes=YYYY-MM` | — | `{ limite_total, gasto_total, percentual, quantidade, estourados }` |
| `POST /api/orcamentos` / `PUT /api/orcamentos/:id` / `DELETE /api/orcamentos/:id` | `{ categoria_id, limite, mes }` | orçamento |
| `GET /api/metas` | — | lista de `{ id, nome, valor_alvo, valor_atual, prazo }` |
| `POST /api/metas` | `{ nome, valor_alvo, valor_atual, prazo }` | meta criada |
| `POST /api/metas/:id/deposito` | `{ valor }` | meta atualizada (o front recarrega a lista em seguida) |
| `DELETE /api/metas/:id` | — | qualquer 2xx |
| `GET /api/resumo?mes=YYYY-MM` | — | `{ receitas, despesas, saldo, taxa_poupanca?, total_transacoes?, por_categoria?: [{ nome, total, cor?, percentual? }], evolucao?: [{ mes, receitas, despesas }] }` — campos opcionais ausentes são calculados no cliente a partir das transações |

Autenticação: `Authorization: Bearer <token>` nas rotas protegidas.

## Estrutura

```
frontend/
├── Dockerfile / nginx.conf / .dockerignore
├── index.html
├── package.json / vite.config.js
├── .env.example / .gitignore
└── src/
    ├── main.jsx / App.jsx / styles.css
    ├── api/
    │   ├── client.js      # fetch com timeout, token e ApiError
    │   ├── mock.js        # banco local (localStorage) + seed de 6 meses
    │   └── index.js       # serviços, normalização e fallback para o mock
    ├── context/           # AuthContext (sessão) e ToastContext (notificações)
    ├── hooks/useAsync.js  # useAsync (carregamento/erro) e useAcao (submits)
    ├── utils/             # format.js (moeda, datas, meses) e derive.js (cálculos)
    └── components/        # LoginPage, Layout, Modal, Estado, VisaoGeral,
                           # GraficoEvolucao, GastosCategoria, Transacoes,
                           # Categorias, Orcamentos, Metas
```

Sem dependências além de `react`, `react-dom`, `vite` e `@vitejs/plugin-react` — gráficos, roteamento por abas (`#hash`) e modais são nativos.
