import { ApiError, getToken, setSession } from './client'
import { mesAtual, ultimosMeses } from '../utils/format'

const DB_KEY = 'df_mock_db_v1'

export const CREDENCIAIS_DEMO = { email: 'demo@financas.app', senha: 'demo123' }

/* ---------- persistência ---------- */
function load() {
  try {
    const bruto = localStorage.getItem(DB_KEY)
    if (bruto) {
      const db = JSON.parse(bruto)
      if (db && Array.isArray(db.transacoes)) return db
    }
  } catch {
    /* banco corrompido: recria */
  }
  const db = seed()
  save(db)
  return db
}

function save(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    /* storage cheio/indisponível: mantém apenas em memória */
  }
}

const delay = (ms = 140) => new Promise((r) => setTimeout(r, ms))

/* ---------- seed determinístico ---------- */
function lcg(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function iso(ano, mes, dia) {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function seed() {
  const rnd = lcg(20260317)
  const hoje = new Date()
  const db = {
    usuarios: [{ id: 1, nome: 'Usuário Demo', email: CREDENCIAIS_DEMO.email, senha: CREDENCIAIS_DEMO.senha }],
    categorias: [
      { id: 1, nome: 'Salário', tipo: 'receita', cor: '#22c55e' },
      { id: 2, nome: 'Freelance', tipo: 'receita', cor: '#14b8a6' },
      { id: 3, nome: 'Investimentos', tipo: 'receita', cor: '#3b82f6' },
      { id: 4, nome: 'Moradia', tipo: 'despesa', cor: '#f97316' },
      { id: 5, nome: 'Alimentação', tipo: 'despesa', cor: '#ef4444' },
      { id: 6, nome: 'Transporte', tipo: 'despesa', cor: '#eab308' },
      { id: 7, nome: 'Lazer', tipo: 'despesa', cor: '#a855f7' },
      { id: 8, nome: 'Saúde', tipo: 'despesa', cor: '#ec4899' },
      { id: 9, nome: 'Assinaturas', tipo: 'despesa', cor: '#f43f5e' },
      { id: 10, nome: 'Educação', tipo: 'despesa', cor: '#6366f1' },
      { id: 11, nome: 'Outros', tipo: 'despesa', cor: '#64748b' },
    ],
    transacoes: [],
    orcamentos: [],
    metas: [
      { id: 1, nome: 'Reserva de emergência', valor_alvo: 10000, valor_atual: 4200, prazo: iso(hoje.getFullYear() + 1, 6, 30) },
      { id: 2, nome: 'Viagem nas férias', valor_alvo: 6000, valor_atual: 1850, prazo: iso(hoje.getFullYear() + 1, 1, 15) },
      { id: 3, nome: 'Notebook novo', valor_alvo: 5500, valor_atual: 900, prazo: iso(hoje.getFullYear(), 12, 20) },
    ],
    seq: 5000,
  }

  const round = (v) => Math.round(v * 100) / 100
  const add = (descricao, valor, tipo, categoria_id, data) => {
    db.seq += 1
    db.transacoes.push({ id: db.seq, descricao, valor: round(valor), tipo, categoria_id, data })
  }

  const meses = ultimosMeses(mesAtual(), 6)
  const diaMax = Math.min(hoje.getDate(), 28)

  meses.forEach((mes, idx) => {
    const [ano, m] = mes.split('-').map(Number)
    const ehAtual = idx === meses.length - 1
    const limiteDia = ehAtual ? Math.min(hoje.getDate(), 28) : 28
    const dia = (d) => Math.min(d, limiteDia, diaMax)

    // Receitas
    add('Salário mensal', 5200 + idx * 60, 'receita', 1, iso(ano, m, 5))
    if (rnd() > 0.35) add('Projeto freelance', round(650 + rnd() * 1200), 'receita', 2, iso(ano, m, dia(18)))
    if (rnd() > 0.5) add('Rendimento de investimentos', round(90 + rnd() * 160), 'receita', 3, iso(ano, m, dia(26)))

    // Despesas fixas
    add('Aluguel + condomínio', 1480, 'despesa', 4, iso(ano, m, 10))
    if (rnd() > 0.4) add('Conta de luz', round(95 + rnd() * 90), 'despesa', 4, iso(ano, m, dia(14)))
    add('Streaming de vídeo', 39.9, 'despesa', 9, iso(ano, m, 8))
    add('Streaming de música', 21.9, 'despesa', 9, iso(ano, m, 8))

    // Variáveis
    const mercados = 2 + Math.floor(rnd() * 2)
    for (let i = 0; i < mercados; i++) {
      add(['Supermercado', 'Feira e hortifruti', 'Compras da semana'][i % 3], round(160 + rnd() * 230), 'despesa', 5, iso(ano, m, dia(4 + i * 8)))
    }
    if (rnd() > 0.3) add('Restaurante / delivery', round(55 + rnd() * 140), 'despesa', 5, iso(ano, m, dia(12 + Math.floor(rnd() * 10))))
    add('Combustível / transporte', round(140 + rnd() * 160), 'despesa', 6, iso(ano, m, dia(9)))
    if (rnd() > 0.4) add('Aplicativo de corrida', round(28 + rnd() * 60), 'despesa', 6, iso(ano, m, dia(20)))
    if (rnd() > 0.25) add(['Cinema', 'Bar com amigos', 'Show'][Math.floor(rnd() * 3)], round(70 + rnd() * 170), 'despesa', 7, iso(ano, m, dia(15 + Math.floor(rnd() * 8))))
    if (rnd() > 0.55) add('Farmácia', round(45 + rnd() * 180), 'despesa', 8, iso(ano, m, dia(16)))
    if (rnd() > 0.6) add('Curso online', round(79 + rnd() * 120), 'despesa', 10, iso(ano, m, dia(7)))
  })

  // Orçamentos do mês atual
  db.orcamentos = [
    { id: 1, categoria_id: 4, limite: 1700, mes: mesAtual() },
    { id: 2, categoria_id: 5, limite: 1300, mes: mesAtual() },
    { id: 3, categoria_id: 6, limite: 420, mes: mesAtual() },
    { id: 4, categoria_id: 7, limite: 300, mes: mesAtual() },
    { id: 5, categoria_id: 9, limite: 80, mes: mesAtual() },
  ]

  return db
}

/* ---------- helpers ---------- */
let dbCache = null
function db() {
  if (!dbCache) dbCache = load()
  return dbCache
}
function persist() {
  save(dbCache)
}
function nextId() {
  const d = db()
  d.seq += 1
  return d.seq
}
function usuarioDemo() {
  return db().usuarios[0]
}
/** Usuário dono do token (ou o demo, quando o token é de uma API real que caiu) */
function usuarioAtual() {
  const token = getToken() || ''
  const id = Number(String(token).replace('mock-token-', ''))
  return db().usuarios.find((u) => u.id === id) || usuarioDemo()
}
function publico(u) {
  return { id: u.id, nome: u.nome, email: u.email }
}

/* ---------- auth ---------- */
const auth = {
  async registrar({ nome, email, senha }) {
    await delay(200)
    const d = db()
    const mail = String(email || '').trim().toLowerCase()
    if (!nome?.trim() || !mail || !senha) throw new ApiError('Preencha nome, e-mail e senha.', { status: 400 })
    if (String(senha).length < 6) throw new ApiError('A senha deve ter pelo menos 6 caracteres.', { status: 400 })
    if (d.usuarios.some((u) => u.email.toLowerCase() === mail)) throw new ApiError('Este e-mail já está cadastrado.', { status: 409 })
    const u = { id: nextId(), nome: nome.trim(), email: mail, senha }
    d.usuarios.push(u)
    persist()
    return { token: `mock-token-${u.id}`, usuario: publico(u) }
  },
  async login({ email, senha }) {
    await delay(200)
    const mail = String(email || '').trim().toLowerCase()
    const u = db().usuarios.find((x) => x.email.toLowerCase() === mail && x.senha === senha)
    if (!u) throw new ApiError('E-mail ou senha inválidos.', { status: 401 })
    return { token: `mock-token-${u.id}`, usuario: publico(u) }
  },
  async me() {
    await delay(80)
    return publico(usuarioAtual())
  },
}

/* ---------- categorias ---------- */
function normalizarCategoria(c) {
  return { id: c.id, nome: String(c.nome || '').trim(), tipo: c.tipo === 'receita' ? 'receita' : 'despesa', cor: c.cor || '#6366f1' }
}

const categorias = {
  async list() {
    await delay()
    return [...db().categorias]
  },
  async create(payload) {
    await delay()
    const d = db()
    const nova = normalizarCategoria(payload)
    if (!nova.nome) throw new ApiError('Informe o nome da categoria.', { status: 400 })
    if (d.categorias.some((c) => c.nome.toLowerCase() === nova.nome.toLowerCase() && c.tipo === nova.tipo)) {
      throw new ApiError('Já existe uma categoria com esse nome e tipo.', { status: 409 })
    }
    nova.id = nextId()
    d.categorias.push(nova)
    persist()
    return nova
  },
  async update(id, payload) {
    await delay()
    const d = db()
    const c = d.categorias.find((x) => x.id === Number(id))
    if (!c) throw new ApiError('Categoria não encontrada.', { status: 404 })
    const nova = normalizarCategoria({ ...c, ...payload })
    if (!nova.nome) throw new ApiError('Informe o nome da categoria.', { status: 400 })
    Object.assign(c, nova)
    persist()
    return c
  },
  async remove(id) {
    await delay()
    const d = db()
    const cid = Number(id)
    if (d.transacoes.some((t) => t.categoria_id === cid)) {
      throw new ApiError('Não é possível excluir: existem transações usando esta categoria.', { status: 409 })
    }
    d.categorias = d.categorias.filter((c) => c.id !== cid)
    d.orcamentos = d.orcamentos.filter((o) => o.categoria_id !== cid)
    persist()
    return { ok: true }
  },
}

/* ---------- transações ---------- */
function normalizarTransacao(t) {
  const d = db()
  const cat = d.categorias.find((c) => c.id === Number(t.categoria_id))
  return {
    descricao: String(t.descricao || '').trim(),
    valor: Math.round(Number(t.valor) * 100) / 100,
    tipo: t.tipo === 'receita' ? 'receita' : 'despesa',
    categoria_id: Number(t.categoria_id) || (cat ? cat.id : null),
    data: String(t.data || '').slice(0, 10),
  }
}

function validarTransacao(t) {
  if (!t.descricao) throw new ApiError('Informe a descrição.', { status: 400 })
  if (!Number.isFinite(t.valor) || t.valor <= 0) throw new ApiError('O valor deve ser maior que zero.', { status: 400 })
  if (!t.categoria_id) throw new ApiError('Selecione uma categoria.', { status: 400 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.data)) throw new ApiError('Informe uma data válida.', { status: 400 })
}

const transacoes = {
  async list(filtros = {}) {
    await delay()
    let lista = [...db().transacoes]
    if (filtros.mes) lista = lista.filter((t) => t.data.startsWith(filtros.mes))
    if (filtros.tipo) lista = lista.filter((t) => t.tipo === filtros.tipo)
    if (filtros.categoria_id) lista = lista.filter((t) => Number(t.categoria_id) === Number(filtros.categoria_id))
    lista.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id))
    return lista
  },
  async create(payload) {
    await delay()
    const d = db()
    const t = normalizarTransacao(payload)
    validarTransacao(t)
    t.id = nextId()
    d.transacoes.push(t)
    persist()
    return t
  },
  async update(id, payload) {
    await delay()
    const d = db()
    const atual = d.transacoes.find((x) => x.id === Number(id))
    if (!atual) throw new ApiError('Transação não encontrada.', { status: 404 })
    const t = normalizarTransacao({ ...atual, ...payload })
    validarTransacao(t)
    Object.assign(atual, t)
    persist()
    return atual
  },
  async remove(id) {
    await delay()
    const d = db()
    const antes = d.transacoes.length
    d.transacoes = d.transacoes.filter((x) => x.id !== Number(id))
    if (d.transacoes.length === antes) throw new ApiError('Transação não encontrada.', { status: 404 })
    persist()
    return { ok: true }
  },
}

/* ---------- orçamentos ---------- */
function gastoNoMes(categoriaId, mes) {
  return db()
    .transacoes.filter((t) => t.tipo === 'despesa' && t.categoria_id === Number(categoriaId) && (!mes || t.data.startsWith(mes)))
    .reduce((s, t) => s + Number(t.valor || 0), 0)
}

function montarOrcamento(o) {
  const cat = db().categorias.find((c) => c.id === Number(o.categoria_id))
  const gasto = Math.round(gastoNoMes(o.categoria_id, o.mes) * 100) / 100
  return {
    id: o.id,
    categoria_id: Number(o.categoria_id),
    categoria: cat?.nome || 'Sem categoria',
    cor: cat?.cor || '#6366f1',
    limite: Number(o.limite),
    gasto,
    mes: o.mes,
    percentual: o.limite > 0 ? Math.round((gasto / o.limite) * 100) : 0,
  }
}

function validarOrcamento(o) {
  if (!o.categoria_id) throw new ApiError('Selecione a categoria.', { status: 400 })
  if (!Number.isFinite(o.limite) || o.limite <= 0) throw new ApiError('O limite deve ser maior que zero.', { status: 400 })
  if (!/^\d{4}-\d{2}$/.test(o.mes)) throw new ApiError('Informe o mês de referência.', { status: 400 })
}

const orcamentos = {
  async list(filtros = {}) {
    await delay()
    let lista = db().orcamentos.map(montarOrcamento)
    if (filtros.mes) lista = lista.filter((o) => o.mes === filtros.mes)
    lista.sort((a, b) => b.percentual - a.percentual)
    return lista
  },
  async resumo(mes = mesAtual()) {
    await delay()
    const lista = db().orcamentos.filter((o) => o.mes === mes).map(montarOrcamento)
    const limite_total = lista.reduce((s, o) => s + o.limite, 0)
    const gasto_total = lista.reduce((s, o) => s + o.gasto, 0)
    return {
      mes,
      limite_total: Math.round(limite_total * 100) / 100,
      gasto_total: Math.round(gasto_total * 100) / 100,
      percentual: limite_total > 0 ? Math.round((gasto_total / limite_total) * 100) : 0,
      quantidade: lista.length,
      estourados: lista.filter((o) => o.gasto > o.limite).length,
    }
  },
  async create(payload) {
    await delay()
    const d = db()
    const o = { categoria_id: Number(payload.categoria_id), limite: Number(payload.limite), mes: payload.mes }
    validarOrcamento(o)
    if (d.orcamentos.some((x) => x.categoria_id === o.categoria_id && x.mes === o.mes)) {
      throw new ApiError('Já existe um orçamento para essa categoria neste mês.', { status: 409 })
    }
    const novo = { id: nextId(), ...o }
    d.orcamentos.push(novo)
    persist()
    return montarOrcamento(novo)
  },
  async update(id, payload) {
    await delay()
    const d = db()
    const o = d.orcamentos.find((x) => x.id === Number(id))
    if (!o) throw new ApiError('Orçamento não encontrado.', { status: 404 })
    const novo = { categoria_id: Number(payload.categoria_id ?? o.categoria_id), limite: Number(payload.limite ?? o.limite), mes: payload.mes ?? o.mes }
    validarOrcamento(novo)
    if (d.orcamentos.some((x) => x.id !== o.id && x.categoria_id === novo.categoria_id && x.mes === novo.mes)) {
      throw new ApiError('Já existe um orçamento para essa categoria neste mês.', { status: 409 })
    }
    Object.assign(o, novo)
    persist()
    return montarOrcamento(o)
  },
  async remove(id) {
    await delay()
    const d = db()
    const antes = d.orcamentos.length
    d.orcamentos = d.orcamentos.filter((x) => x.id !== Number(id))
    if (d.orcamentos.length === antes) throw new ApiError('Orçamento não encontrado.', { status: 404 })
    persist()
    return { ok: true }
  },
}

/* ---------- metas ---------- */
function normalizarMeta(m) {
  return {
    nome: String(m.nome || '').trim(),
    valor_alvo: Math.round(Number(m.valor_alvo) * 100) / 100,
    valor_atual: Math.round(Number(m.valor_atual || 0) * 100) / 100,
    prazo: m.prazo ? String(m.prazo).slice(0, 10) : null,
  }
}

function validarMeta(m) {
  if (!m.nome) throw new ApiError('Informe o nome da meta.', { status: 400 })
  if (!Number.isFinite(m.valor_alvo) || m.valor_alvo <= 0) throw new ApiError('O valor da meta deve ser maior que zero.', { status: 400 })
  if (!Number.isFinite(m.valor_atual) || m.valor_atual < 0) throw new ApiError('Valor atual inválido.', { status: 400 })
}

const metas = {
  async list() {
    await delay()
    return db().metas.map((m) => ({ ...m }))
  },
  async create(payload) {
    await delay()
    const d = db()
    const m = normalizarMeta(payload)
    validarMeta(m)
    const nova = { id: nextId(), ...m }
    if (nova.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(nova.prazo)) nova.prazo = null
    d.metas.push(nova)
    persist()
    return nova
  },
  async deposito(id, valor) {
    await delay()
    const d = db()
    const m = d.metas.find((x) => x.id === Number(id))
    if (!m) throw new ApiError('Meta não encontrada.', { status: 404 })
    const v = Math.round(Number(valor) * 100) / 100
    if (!Number.isFinite(v) || v <= 0) throw new ApiError('O valor do depósito deve ser maior que zero.', { status: 400 })
    m.valor_atual = Math.round((Number(m.valor_atual) + v) * 100) / 100
    persist()
    return { ...m }
  },
  async remove(id) {
    await delay()
    const d = db()
    const antes = d.metas.length
    d.metas = d.metas.filter((x) => x.id !== Number(id))
    if (d.metas.length === antes) throw new ApiError('Meta não encontrada.', { status: 404 })
    persist()
    return { ok: true }
  },
}

/* ---------- resumo ---------- */
function calcularResumo(mes) {
  const d = db()
  const doMes = d.transacoes.filter((t) => t.data.startsWith(mes))
  const receitas = Math.round(doMes.filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor, 0) * 100) / 100
  const despesas = Math.round(doMes.filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valor, 0) * 100) / 100

  const mapa = new Map()
  doMes
    .filter((t) => t.tipo === 'despesa')
    .forEach((t) => {
      const cat = d.categorias.find((c) => c.id === t.categoria_id)
      const chave = t.categoria_id ?? 'sem'
      const atual = mapa.get(chave) || { categoria_id: t.categoria_id ?? null, nome: cat?.nome || 'Sem categoria', cor: cat?.cor || '#64748b', total: 0 }
      atual.total += t.valor
      mapa.set(chave, atual)
    })
  const por_categoria = [...mapa.values()]
    .map((x) => ({ ...x, total: Math.round(x.total * 100) / 100, percentual: despesas > 0 ? Math.round((x.total / despesas) * 100) : 0 }))
    .sort((a, b) => b.total - a.total)

  const evolucao = ultimosMeses(mes, 6).map((m) => {
    const ts = d.transacoes.filter((t) => t.data.startsWith(m))
    return {
      mes: m,
      receitas: Math.round(ts.filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor, 0) * 100) / 100,
      despesas: Math.round(ts.filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valor, 0) * 100) / 100,
    }
  })

  const total_transacoes = doMes.length
  const economizado = Math.round((receitas - despesas) * 100) / 100
  const taxa_poupanca = receitas > 0 ? Math.round((economizado / receitas) * 100) : 0

  return { mes, receitas, despesas, saldo: economizado, economizado, taxa_poupanca, total_transacoes, por_categoria, evolucao }
}

const resumo = {
  async get(mes = mesAtual()) {
    await delay(160)
    return calcularResumo(mes)
  },
}

/* ---------- sessão demo ---------- */
/** Ponto de entrada quando a API real não responde: garante sessão no usuário demo. */
export function entrarEmModoDemo() {
  setSession('mock-token-1', publico(usuarioDemo()))
}

export const mock = { auth, categorias, transacoes, orcamentos, metas, resumo, entrarEmModoDemo }
