const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })

export function brl(valor) {
  return brlFmt.format(Number.isFinite(Number(valor)) ? Number(valor) : 0)
}

export function brlCurto(valor) {
  return brlCompact.format(Number.isFinite(Number(valor)) ? Number(valor) : 0)
}

export function pct(parte, total) {
  if (!total) return 0
  return Math.round((parte / total) * 100)
}

/** 'YYYY-MM' do mês atual (ou da data informada) */
export function mesDe(data = new Date()) {
  const d = typeof data === 'string' ? new Date(`${data}T00:00:00`) : data
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function mesAtual() {
  return mesDe(new Date())
}

/** 'YYYY-MM-DD' de hoje */
export function hojeISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** 'YYYY-MM' -> 'mar/2026' */
export function rotuloMes(mes, longo = false) {
  if (!mes || !/^\d{4}-\d{2}/.test(mes)) return mes || ''
  const [ano, m] = mes.split('-')
  const idx = Number(m) - 1
  if (idx < 0 || idx > 11) return mes
  return longo ? `${MESES_LONGOS[idx]} de ${ano}` : `${MESES[idx]}/${ano.slice(2)}`
}

/** 'YYYY-MM-DD' -> '05/03/2026' */
export function dataBR(iso) {
  if (!iso) return '—'
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-')
  if (!ano || !mes || !dia) return String(iso)
  return `${dia}/${mes}/${ano}`
}

/** Soma (ou subtrai) meses de 'YYYY-MM' */
export function addMeses(mes, delta) {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(ano, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Últimos N meses terminando em `mes` (inclusive), em ordem crescente */
export function ultimosMeses(mes, n = 6) {
  const out = []
  for (let i = n - 1; i >= 0; i--) out.push(addMeses(mes, -i))
  return out
}

/** Lista de meses para <select>: 12 meses até o mês atual (+ opcional futuros) */
export function opcoesMeses(ate = mesAtual(), quantidade = 12) {
  const out = []
  for (let i = 0; i < quantidade; i++) out.push(addMeses(ate, -i))
  return out
}

/** Converte texto digitado ("1.234,56" ou "1234.56") em número */
export function parseValor(texto) {
  if (typeof texto === 'number') return texto
  const limpo = String(texto || '').trim().replace(/\s|R\$/g, '')
  if (!limpo) return NaN
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  return Number(normalizado)
}

export function formatarNumeroInput(valor) {
  return Number(valor || 0).toFixed(2).replace('.', ',')
}

export const CORES_CATEGORIA = ['#22c55e', '#f97316', '#ef4444', '#3b82f6', '#a855f7', '#ec4899', '#eab308', '#14b8a6', '#6366f1', '#f43f5e']
