import { brl, brlCurto, rotuloMes } from '../utils/format'
import { Vazio } from './Estado'

const COR_RECEITA = '#34d399'
const COR_DESPESA = '#fb7185'

function escalaBonita(max) {
  if (!Number.isFinite(max) || max <= 0) return 1000
  const exp = Math.floor(Math.log10(max))
  const base = 10 ** exp
  const f = max / base
  const mult = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return mult * base
}

/** Gráfico de barras agrupadas (receitas x despesas) dos últimos meses, em SVG puro. */
export default function GraficoEvolucao({ dados = [] }) {
  const temDados = dados.some((d) => Number(d.receitas) > 0 || Number(d.despesas) > 0)
  if (!dados.length || !temDados) {
    return <Vazio titulo="Sem dados no período" descricao="Registre transações para ver a evolução dos últimos 6 meses." />
  }

  const L = 680
  const A = 280
  const margem = { topo: 18, direita: 12, base: 36, esquerda: 62 }
  const larguraUtil = L - margem.esquerda - margem.direita
  const alturaUtil = A - margem.topo - margem.base
  const maxValor = escalaBonita(Math.max(...dados.map((d) => Math.max(Number(d.receitas) || 0, Number(d.despesas) || 0))))
  const passo = larguraUtil / dados.length
  const larguraBarra = Math.min(26, Math.max(12, passo * 0.24))
  const espacoEntre = 6
  const baseY = margem.topo + alturaUtil

  const yDe = (valor) => margem.topo + alturaUtil * (1 - Math.max(0, Number(valor) || 0) / maxValor)
  const linhas = [0, 0.25, 0.5, 0.75, 1]

  const resumo = dados.map((d) => `${rotuloMes(d.mes)}: receitas ${brl(d.receitas)}, despesas ${brl(d.despesas)}`).join('; ')

  return (
    <figure className="grafico">
      <div className="grafico__legenda" aria-hidden="true">
        <span className="grafico__legenda-item">
          <i style={{ background: COR_RECEITA }} /> Receitas
        </span>
        <span className="grafico__legenda-item">
          <i style={{ background: COR_DESPESA }} /> Despesas
        </span>
      </div>

      <div className="grafico__area">
        <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Evolução mensal de receitas e despesas. ${resumo}`} preserveAspectRatio="xMidYMid meet">
          {linhas.map((t) => {
            const y = margem.topo + alturaUtil * (1 - t)
            return (
              <g key={t}>
                <line x1={margem.esquerda} x2={L - margem.direita} y1={y} y2={y} stroke="currentColor" strokeOpacity={t === 0 ? 0.35 : 0.12} strokeWidth="1" strokeDasharray={t === 0 ? undefined : '4 5'} />
                <text x={margem.esquerda - 10} y={y + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.7">
                  {brlCurto(maxValor * t)}
                </text>
              </g>
            )
          })}

          {dados.map((d, i) => {
            const centro = margem.esquerda + passo * i + passo / 2
            const xReceita = centro - espacoEntre / 2 - larguraBarra
            const xDespesa = centro + espacoEntre / 2
            const hReceita = Math.max(0, baseY - yDe(d.receitas))
            const hDespesa = Math.max(0, baseY - yDe(d.despesas))
            return (
              <g key={d.mes}>
                <rect x={xReceita} y={baseY - hReceita} width={larguraBarra} height={hReceita} rx="4" fill={COR_RECEITA}>
                  <title>{`${rotuloMes(d.mes)} — Receitas: ${brl(d.receitas)}`}</title>
                </rect>
                <rect x={xDespesa} y={baseY - hDespesa} width={larguraBarra} height={hDespesa} rx="4" fill={COR_DESPESA}>
                  <title>{`${rotuloMes(d.mes)} — Despesas: ${brl(d.despesas)}`}</title>
                </rect>
                <text x={centro} y={A - 12} textAnchor="middle" fontSize="12" fill="currentColor" fillOpacity="0.78">
                  {rotuloMes(d.mes)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <figcaption className="sr-only">
        <table>
          <caption>Evolução mensal de receitas e despesas</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Receitas</th>
              <th scope="col">Despesas</th>
            </tr>
          </thead>
          <tbody>
            {dados.map((d) => (
              <tr key={d.mes}>
                <th scope="row">{rotuloMes(d.mes, true)}</th>
                <td>{brl(d.receitas)}</td>
                <td>{brl(d.despesas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}
