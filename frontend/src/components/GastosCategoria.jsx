import { brl, brlCurto } from '../utils/format'
import { Vazio } from './Estado'

const RAIO = 54
const CIRC = 2 * Math.PI * RAIO

/** Rosca (donut) em SVG + legenda com barras horizontais. */
export default function GastosCategoria({ dados = [], total = 0 }) {
  const totalCalc = total || dados.reduce((s, d) => s + (Number(d.total) || 0), 0)
  if (!dados.length || totalCalc <= 0) {
    return <Vazio titulo="Nenhuma despesa neste mês" descricao="Quando você registrar despesas, a divisão por categoria aparece aqui." />
  }

  let acumulado = 0
  const fatias = dados.map((d) => {
    const fracao = (Number(d.total) || 0) / totalCalc
    const fatia = { ...d, fracao, offset: acumulado }
    acumulado += fracao
    return fatia
  })

  return (
    <div className="rosca">
      <div className="rosca__grafico">
        <svg viewBox="0 0 140 140" role="img" aria-label={`Gastos por categoria. Total de ${brl(totalCalc)}. ${dados.map((d) => `${d.nome}: ${brl(d.total)} (${Math.round((d.total / totalCalc) * 100)}%)`).join('; ')}`}>
          <circle cx="70" cy="70" r={RAIO} fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="20" />
          {fatias.map((f) => (
            <circle
              key={f.nome}
              cx="70"
              cy="70"
              r={RAIO}
              fill="none"
              stroke={f.cor}
              strokeWidth="20"
              strokeDasharray={`${Math.max(0, f.fracao * CIRC - 1.6)} ${CIRC}`}
              strokeDashoffset={-f.offset * CIRC}
              transform="rotate(-90 70 70)"
            >
              <title>{`${f.nome}: ${brl(f.total)}`}</title>
            </circle>
          ))}
          <text x="70" y="67" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">
            {brlCurto(totalCalc)}
          </text>
          <text x="70" y="84" textAnchor="middle" fontSize="9.5" fill="currentColor" fillOpacity="0.7">
            em despesas
          </text>
        </svg>
      </div>

      <ul className="rosca__legenda">
        {fatias.map((f) => {
          const p = Math.round(f.fracao * 100)
          return (
            <li key={f.nome} className="rosca__item">
              <div className="rosca__linha">
                <span className="rosca__nome">
                  <i style={{ background: f.cor }} aria-hidden="true" />
                  {f.nome}
                </span>
                <span className="rosca__valor">
                  {brl(f.total)} <small>{p}%</small>
                </span>
              </div>
              <div className="rosca__barra" aria-hidden="true">
                <span style={{ width: `${p}%`, background: f.cor }} />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
