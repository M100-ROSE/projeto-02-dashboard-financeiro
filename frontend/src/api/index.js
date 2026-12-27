import { http, ApiError, getUsuarioSalvo } from './client'
import { mock, entrarEmModoDemo, CREDENCIAIS_DEMO } from './mock'

export { ApiError, API_URL, getToken, getUsuarioSalvo, setSession, clearSession, getUsuarioSalvo as getUsuario } from './client'
export { CREDENCIAIS_DEMO }

/* ------------------------------------------------------------------ *
 *  Modo demonstração (fallback local)
 *  Ativado quando a API não responde (erro de rede/timeout), retorna
 *  5xx ou 404 (rota ainda não disponível). Erros 4xx de negócio
 *  (400/401/403/409/422) são propagados como erros reais.
 * ------------------------------------------------------------------ */
let modoDemo = false
const ouvintes = new Set()

export function emModoDemo() {
  return modoDemo
}

export function onModoDemo(cb) {
  ouvintes.add(cb)
  return () => ouvintes.delete(cb)
}

function ativarModoDemo() {
  if (modoDemo) return
  modoDemo = true
  entrarEmModoDemo()
  ouvintes.forEach((cb) => cb(true))
}

function deveCairNoMock(e) {
  if (!(e instanceof ApiError)) return false
  return e.network || e.status >= 500 || e.status === 404
}

async function comFallback(real, fallback) {
  if (modoDemo) return fallback()
  try {
    return await real()
  } catch (e) {
    if (deveCairNoMock(e)) {
      ativarModoDemo()
      return fallback()
    }
    throw e
  }
}

/* ---------------------------- normalizadores ---------------------------- */
function listaDe(data, ...chaves) {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    for (const k of chaves) if (Array.isArray(data[k])) return data[k]
    for (const v of Object.values(data)) if (Array.isArray(v)) return v
  }
  return []
}

const num = (v, padrao = 0) => {
  if (v === undefined || v === null || v === '') return padrao
  const n = Number(v)
  return Number.isFinite(n) ? n : padrao
}

const texto = (...vals) => {
  for (const v of vals) if (typeof v === 'string' && v.trim()) return v.trim()
  return ''
}

export function normalizarUsuario(u) {
  if (!u || typeof u !== 'object') return null
  const email = texto(u.email, u.usuario?.email)
  return {
    id: u.id ?? u._id ?? u.usuario_id ?? null,
    nome: texto(u.nome, u.name, u.usuario?.nome, email ? email.split('@')[0] : '') || 'Usuário',
    email,
  }
}

function normalizarSessao(data) {
  const raiz = data?.dados ?? data?.data ?? data ?? {}
  const token = texto(raiz.token, raiz.access_token, raiz.accessToken, raiz.jwt, data?.token)
  const usuario = normalizarUsuario(raiz.usuario ?? raiz.user ?? raiz.perfil ?? data?.usuario ?? data?.user) || getUsuarioSalvo()
  return { token, usuario }
}

export function normalizarCategoria(c) {
  return {
    id: c.id ?? c._id ?? c.categoria_id,
    nome: texto(c.nome, c.name, c.titulo, c.descricao) || 'Sem nome',
    tipo: String(c.tipo ?? c.type ?? 'despesa').toLowerCase() === 'receita' ? 'receita' : 'despesa',
    cor: texto(c.cor, c.color, c.cor_hex) || '#6366f1',
  }
}

export function normalizarTransacao(t) {
  const cat = t.categoria && typeof t.categoria === 'object' ? t.categoria : null
  const tipoBruto = String(t.tipo ?? t.type ?? (num(t.valor) < 0 ? 'despesa' : 'despesa')).toLowerCase()
  return {
    id: t.id ?? t._id ?? t.transacao_id,
    descricao: texto(t.descricao, t.nome, t.title, t.title ?? '') || 'Sem descrição',
    valor: Math.abs(num(t.valor ?? t.amount ?? t.valor_total)),
    tipo: tipoBruto === 'receita' || tipoBruto === 'entrada' || tipoBruto === 'income' ? 'receita' : 'despesa',
    categoria_id: t.categoria_id ?? t.categoriaId ?? cat?.id ?? null,
    categoria: texto(t.categoria_nome, cat?.nome, typeof t.categoria === 'string' ? t.categoria : ''),
    cor: texto(t.categoria_cor, cat?.cor),
    data: String(texto(t.data, t.date, t.created_at, t.criado_em) || '').slice(0, 10),
  }
}

export function normalizarOrcamento(o, categorias = []) {
  const cat = o.categoria && typeof o.categoria === 'object' ? o.categoria : null
  const cid = o.categoria_id ?? o.categoriaId ?? cat?.id ?? null
  const ref = categorias.find((c) => String(c.id) === String(cid))
  const gastoBruto = o.gasto ?? o.valor_gasto ?? o.total_gasto ?? o.gasto_total ?? o.usado
  return {
    id: o.id ?? o._id ?? o.orcamento_id,
    categoria_id: cid,
    categoria: texto(o.categoria_nome, cat?.nome, typeof o.categoria === 'string' ? o.categoria : '', ref?.nome) || 'Sem categoria',
    cor: texto(o.cor, cat?.cor, ref?.cor) || '#6366f1',
    limite: num(o.limite ?? o.valor_limite ?? o.limite_gasto ?? o.meta ?? o.valor),
    gasto: gastoBruto === undefined || gastoBruto === null ? null : num(gastoBruto),
    mes: texto(o.mes, o.mes_referencia, o.periodo) || null,
  }
}

export function normalizarMeta(m) {
  return {
    id: m.id ?? m._id ?? m.meta_id,
    nome: texto(m.nome, m.titulo, m.descricao, m.name) || 'Meta',
    valor_alvo: num(m.valor_alvo ?? m.meta ?? m.alvo ?? m.valor_objetivo ?? m.objetivo),
    valor_atual: num(m.valor_atual ?? m.valor_guardado ?? m.atual ?? m.progresso ?? m.acumulado),
    prazo: m.prazo ? String(m.prazo).slice(0, 10) : null,
  }
}

function normalizarPorCategoria(bruto) {
  if (!bruto) return null
  let arr = []
  if (Array.isArray(bruto)) arr = bruto
  else if (typeof bruto === 'object') arr = Object.entries(bruto).map(([nome, valor]) => (valor && typeof valor === 'object' ? { nome, ...valor } : { nome, total: valor }))
  if (!arr.length) return null
  return arr
    .map((c) => ({
      categoria_id: c.categoria_id ?? c.id ?? null,
      nome: texto(c.nome, c.categoria, c.name, typeof c.categoria === 'string' ? c.categoria : '') || 'Sem categoria',
      cor: texto(c.cor, c.color, c.categoria_cor),
      total: num(c.total ?? c.valor ?? c.gasto ?? c.soma ?? c.amount),
      percentual: c.percentual !== undefined ? num(c.percentual) : null,
    }))
    .sort((a, b) => b.total - a.total)
}

function normalizarEvolucao(bruto) {
  if (!Array.isArray(bruto) || !bruto.length) return null
  return bruto
    .map((e) => ({
      mes: texto(e.mes, e.month, e.periodo).slice(0, 7),
      receitas: num(e.receitas ?? e.total_receitas ?? e.entradas ?? e.receita),
      despesas: num(e.despesas ?? e.total_despesas ?? e.saidas ?? e.despesa),
    }))
    .filter((e) => /^\d{4}-\d{2}$/.test(e.mes))
    .sort((a, b) => (a.mes < b.mes ? -1 : 1))
}

export function normalizarResumo(data) {
  const r = data?.resumo ?? data?.dados ?? data ?? {}
  const receitas = r.receitas ?? r.total_receitas ?? r.entradas
  const despesas = r.despesas ?? r.total_despesas ?? r.saidas
  const saldo = r.saldo ?? r.balanco ?? (receitas !== undefined && despesas !== undefined ? num(receitas) - num(despesas) : undefined)
  return {
    mes: texto(r.mes),
    receitas: receitas === undefined ? null : num(receitas),
    despesas: despesas === undefined ? null : num(despesas),
    saldo: saldo === undefined ? null : num(saldo),
    taxa_poupanca: r.taxa_poupanca !== undefined ? num(r.taxa_poupanca) : null,
    total_transacoes: r.total_transacoes !== undefined ? num(r.total_transacoes) : r.quantidade !== undefined ? num(r.quantidade) : null,
    por_categoria: normalizarPorCategoria(r.por_categoria ?? r.gastos_por_categoria ?? r.categorias),
    evolucao: normalizarEvolucao(r.evolucao ?? r.evolucao_mensal ?? r.historico ?? r.ultimos_meses),
  }
}

function queryString(params) {
  const q = new URLSearchParams()
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, v)
  })
  const s = q.toString()
  return s ? `?${s}` : ''
}

/* ---------------------------- API pública ---------------------------- */
export const api = {
  auth: {
    registrar(payload) {
      return comFallback(
        async () => normalizarSessao(await http('/api/auth/registrar', { method: 'POST', body: payload, auth: false })),
        () => mock.auth.registrar(payload),
      )
    },
    login(payload) {
      return comFallback(
        async () => normalizarSessao(await http('/api/auth/login', { method: 'POST', body: payload, auth: false })),
        () => mock.auth.login(payload),
      )
    },
    me() {
      return comFallback(
        async () => {
          const data = await http('/api/auth/me')
          return normalizarUsuario(data?.usuario ?? data?.user ?? data?.perfil ?? data) || getUsuarioSalvo()
        },
        () => mock.auth.me(),
      )
    },
  },

  transacoes: {
    list(filtros = {}) {
      const qs = queryString({ mes: filtros.mes, tipo: filtros.tipo, categoria_id: filtros.categoria_id })
      return comFallback(
        async () => listaDe(await http(`/api/transacoes${qs}`), 'transacoes', 'items', 'data').map(normalizarTransacao),
        () => mock.transacoes.list(filtros),
      )
    },
    create(payload) {
      return comFallback(
        async () => {
          const data = await http('/api/transacoes', { method: 'POST', body: payload })
          return normalizarTransacao(data?.transacao ?? data?.dados ?? data ?? payload)
        },
        () => mock.transacoes.create(payload),
      )
    },
    update(id, payload) {
      return comFallback(
        async () => {
          const data = await http(`/api/transacoes/${encodeURIComponent(id)}`, { method: 'PUT', body: payload })
          return normalizarTransacao(data?.transacao ?? data?.dados ?? data ?? payload)
        },
        () => mock.transacoes.update(id, payload),
      )
    },
    remove(id) {
      return comFallback(
        () => http(`/api/transacoes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        () => mock.transacoes.remove(id),
      )
    },
  },

  categorias: {
    list() {
      return comFallback(
        async () => listaDe(await http('/api/categorias'), 'categorias', 'items', 'data').map(normalizarCategoria),
        () => mock.categorias.list(),
      )
    },
    create(payload) {
      return comFallback(
        async () => {
          const data = await http('/api/categorias', { method: 'POST', body: payload })
          return normalizarCategoria(data?.categoria ?? data?.dados ?? data ?? payload)
        },
        () => mock.categorias.create(payload),
      )
    },
    update(id, payload) {
      return comFallback(
        async () => {
          const data = await http(`/api/categorias/${encodeURIComponent(id)}`, { method: 'PUT', body: payload })
          return normalizarCategoria(data?.categoria ?? data?.dados ?? data ?? payload)
        },
        () => mock.categorias.update(id, payload),
      )
    },
    remove(id) {
      return comFallback(
        () => http(`/api/categorias/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        () => mock.categorias.remove(id),
      )
    },
  },

  orcamentos: {
    list(filtros = {}) {
      const qs = queryString({ mes: filtros.mes })
      return comFallback(
        async () => listaDe(await http(`/api/orcamentos${qs}`), 'orcamentos', 'items', 'data').map((o) => normalizarOrcamento(o)),
        () => mock.orcamentos.list(filtros),
      )
    },
    resumo(mes) {
      const qs = queryString({ mes })
      return comFallback(
        async () => {
          const data = await http(`/api/orcamentos/resumo${qs}`)
          const r = data?.resumo ?? data?.dados ?? data ?? {}
          return {
            limite_total: num(r.limite_total ?? r.total_limite ?? r.limites),
            gasto_total: num(r.gasto_total ?? r.total_gasto ?? r.gastos),
            percentual: r.percentual !== undefined ? num(r.percentual) : null,
            quantidade: num(r.quantidade ?? r.total),
            estourados: num(r.estourados),
          }
        },
        () => mock.orcamentos.resumo(mes),
      )
    },
    create(payload) {
      return comFallback(
        async () => {
          const data = await http('/api/orcamentos', { method: 'POST', body: payload })
          return normalizarOrcamento(data?.orcamento ?? data?.dados ?? data ?? payload)
        },
        () => mock.orcamentos.create(payload),
      )
    },
    update(id, payload) {
      return comFallback(
        async () => {
          const data = await http(`/api/orcamentos/${encodeURIComponent(id)}`, { method: 'PUT', body: payload })
          return normalizarOrcamento(data?.orcamento ?? data?.dados ?? data ?? payload)
        },
        () => mock.orcamentos.update(id, payload),
      )
    },
    remove(id) {
      return comFallback(
        () => http(`/api/orcamentos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        () => mock.orcamentos.remove(id),
      )
    },
  },

  metas: {
    list() {
      return comFallback(
        async () => listaDe(await http('/api/metas'), 'metas', 'items', 'data').map(normalizarMeta),
        () => mock.metas.list(),
      )
    },
    create(payload) {
      return comFallback(
        async () => {
          const data = await http('/api/metas', { method: 'POST', body: payload })
          return normalizarMeta(data?.meta ?? data?.dados ?? data ?? payload)
        },
        () => mock.metas.create(payload),
      )
    },
    deposito(id, valor) {
      return comFallback(
        async () => {
          const data = await http(`/api/metas/${encodeURIComponent(id)}/deposito`, { method: 'POST', body: { valor } })
          const meta = data?.meta ?? data?.dados ?? data
          return meta && typeof meta === 'object' && meta.id !== undefined ? normalizarMeta(meta) : null
        },
        () => mock.metas.deposito(id, valor),
      )
    },
    remove(id) {
      return comFallback(
        () => http(`/api/metas/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        () => mock.metas.remove(id),
      )
    },
  },

  resumo: {
    get(mes) {
      const qs = queryString({ mes })
      return comFallback(
        async () => normalizarResumo(await http(`/api/resumo${qs}`)),
        () => mock.resumo.get(mes),
      )
    },
  },
}
