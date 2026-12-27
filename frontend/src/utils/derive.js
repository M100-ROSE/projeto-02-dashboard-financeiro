import { ultimosMeses } from './format'

const soma = (arr, campo) => arr.reduce((s, x) => s + (Number(x[campo]) || 0), 0)
const arred = (v) => Math.round(v * 100) / 100

export function transacoesDoMes(transacoes, mes) {
  return transacoes.filter((t) => String(t.data || '').startsWith(mes))
}

/** Gastos (despesas) agrupados por categoria dentro de um mês, com cor e percentual. */
export function gastosPorCategoria(transacoes, categorias, mes) {
  const doMes = transacoesDoMes(transacoes, mes).filter((t) => t.tipo === 'despesa')
  const total = soma(doMes, 'valor')
  const mapa = new Map()
  doMes.forEach((t) => {
    const cat = categorias.find((c) => String(c.id) === String(t.categoria_id))
    const chave = t.categoria_id ?? 'sem'
    const atual = mapa.get(chave) || {
      categoria_id: t.categoria_id ?? null,
      nome: cat?.nome || t.categoria || 'Sem categoria',
      cor: cat?.cor || t.cor || '#64748b',
      total: 0,
    }
    atual.total += Number(t.valor) || 0
    mapa.set(chave, atual)
  })
  return [...mapa.values()]
    .map((c) => ({ ...c, total: arred(c.total), percentual: total > 0 ? Math.round((c.total / total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
}

/** Resumo completo derivado no cliente (usado para completar o que a API não retornar). */
export function derivarResumo({ transacoes, categorias, mes }) {
  const doMes = transacoesDoMes(transacoes, mes)
  const receitas = arred(soma(doMes.filter((t) => t.tipo === 'receita'), 'valor'))
  const despesas = arred(soma(doMes.filter((t) => t.tipo === 'despesa'), 'valor'))
  const evolucao = ultimosMeses(mes, 6).map((m) => {
    const ts = transacoesDoMes(transacoes, m)
    return {
      mes: m,
      receitas: arred(soma(ts.filter((t) => t.tipo === 'receita'), 'valor')),
      despesas: arred(soma(ts.filter((t) => t.tipo === 'despesa'), 'valor')),
    }
  })
  return {
    receitas,
    despesas,
    saldo: arred(receitas - despesas),
    total_transacoes: doMes.length,
    taxa_poupanca: receitas > 0 ? Math.round(((receitas - despesas) / receitas) * 100) : 0,
    por_categoria: gastosPorCategoria(transacoes, categorias, mes),
    evolucao,
  }
}
