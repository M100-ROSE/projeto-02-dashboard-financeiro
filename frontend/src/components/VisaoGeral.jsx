import { useMemo } from 'react'
import { api } from '../api'
import { useAsync } from '../hooks/useAsync'
import { derivarResumo } from '../utils/derive'
import { brl, dataBR, opcoesMeses, rotuloMes } from '../utils/format'
import { Carregando, ErroEstado, Vazio } from './Estado'
import GraficoEvolucao from './GraficoEvolucao'
import GastosCategoria from './GastosCategoria'

function CardResumo({ rotulo, valor, detalhe, tom, icone }) {
  return (
    <article className={`card-resumo card-resumo--${tom}`}>
      <div className="card-resumo__topo">
        <span className="card-resumo__icone" aria-hidden="true">
          {icone}
        </span>
        <h3 className="card-resumo__rotulo">{rotulo}</h3>
      </div>
      <p className="card-resumo__valor">{valor}</p>
      {detalhe && <p className="card-resumo__detalhe">{detalhe}</p>}
    </article>
  )
}

const ICONES = {
  receita: (
    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
      <path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  despesa: (
    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
      <path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  saldo: (
    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
      <path d="M4 8.5h16v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 8.5l2.6-3.6a1.5 1.5 0 0 1 1.2-.6h8.4a1.5 1.5 0 0 1 1.2.6L20 8.5M15.5 14h2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  poupanca: (
    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
      <path d="M4 19V5M4 19h16M7.5 15.5l3.5-4 3 2.4 4.5-5.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
}

export default function VisaoGeral({ mes, setMes, irPara }) {
  const { data, carregando, erro, recarregar } = useAsync(async () => {
    const [resumoApi, transacoes, categorias] = await Promise.all([api.resumo.get(mes), api.transacoes.list({}), api.categorias.list()])
    return { resumoApi, transacoes, categorias }
  }, [mes])

  const resumo = useMemo(() => {
    if (!data) return null
    const { resumoApi, transacoes, categorias } = data
    const calc = derivarResumo({ transacoes, categorias, mes })
    const r = resumoApi || {}

    const porCategoria = r.por_categoria?.length
      ? r.por_categoria.map((c) => ({
          ...c,
          cor: c.cor || categorias.find((x) => String(x.id) === String(c.categoria_id))?.cor || '#64748b',
        }))
      : calc.por_categoria

    const receitas = r.receitas ?? calc.receitas
    const despesas = r.despesas ?? calc.despesas
    const saldo = r.saldo ?? receitas - despesas

    const transacoesMes = transacoes
      .filter((t) => String(t.data || '').startsWith(mes))
      .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))

    return {
      receitas,
      despesas,
      saldo,
      taxa_poupanca: r.taxa_poupanca ?? (receitas > 0 ? Math.round((saldo / receitas) * 100) : 0),
      total_transacoes: r.total_transacoes ?? transacoesMes.length,
      por_categoria: porCategoria,
      evolucao: r.evolucao?.length ? r.evolucao : calc.evolucao,
      ultimas: transacoesMes.slice(0, 5),
      categorias,
    }
  }, [data, mes])

  const meses = opcoesMeses()
  const carregandoInicial = carregando && !resumo

  return (
    <div className="pagina">
      <div className="pagina__cabecalho">
        <div>
          <h1 className="pagina__titulo">Visão geral</h1>
          <p className="pagina__subtitulo">Resumo de {rotuloMes(mes, true)}</p>
        </div>
        <div className="campo campo--inline">
          <label htmlFor="visao-mes">Mês de referência</label>
          <select id="visao-mes" value={mes} onChange={(e) => setMes(e.target.value)}>
            {meses.map((m) => (
              <option key={m} value={m}>
                {rotuloMes(m, true)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {carregandoInicial && <Carregando texto="Carregando seu resumo…" />}

      {!resumo && erro && !carregando && <ErroEstado erro={erro} aoTentar={recarregar} />}

      {resumo && (
        <>
          {erro && <ErroEstado erro={erro} aoTentar={recarregar} titulo="Não foi possível atualizar o resumo" />}

          <section className="cards-resumo" aria-label="Resumo do mês">
            <CardResumo
              tom="receita"
              rotulo="Receitas"
              icone={ICONES.receita}
              valor={brl(resumo.receitas)}
              detalhe={`Total recebido em ${rotuloMes(mes)}`}
            />
            <CardResumo
              tom="despesa"
              rotulo="Despesas"
              icone={ICONES.despesa}
              valor={brl(resumo.despesas)}
              detalhe={`Total gasto em ${rotuloMes(mes)}`}
            />
            <CardResumo
              tom={resumo.saldo < 0 ? 'negativo' : 'saldo'}
              rotulo="Saldo do mês"
              icone={ICONES.saldo}
              valor={brl(resumo.saldo)}
              detalhe={resumo.saldo < 0 ? 'Você gastou mais do que recebeu' : 'Receitas menos despesas'}
            />
            <CardResumo
              tom="poupanca"
              rotulo="Taxa de poupança"
              icone={ICONES.poupanca}
              valor={`${resumo.taxa_poupanca}%`}
              detalhe={`${resumo.total_transacoes} transaç${resumo.total_transacoes === 1 ? 'ão' : 'ões'} no mês`}
            />
          </section>

          <section className="grid-graficos">
            <article className="painel" aria-labelledby="titulo-evolucao">
              <header className="painel__cabecalho">
                <div>
                  <h2 id="titulo-evolucao" className="painel__titulo">
                    Evolução dos últimos 6 meses
                  </h2>
                  <p className="painel__descricao">Receitas e despesas por mês</p>
                </div>
              </header>
              <GraficoEvolucao dados={resumo.evolucao} />
            </article>

            <article className="painel" aria-labelledby="titulo-categorias">
              <header className="painel__cabecalho">
                <div>
                  <h2 id="titulo-categorias" className="painel__titulo">
                    Gastos por categoria
                  </h2>
                  <p className="painel__descricao">Despesas de {rotuloMes(mes, true)}</p>
                </div>
              </header>
              <GastosCategoria dados={resumo.por_categoria} total={resumo.despesas && resumo.por_categoria.length ? resumo.por_categoria.reduce((s, c) => s + c.total, 0) : 0} />
            </article>
          </section>

          <section className="painel" aria-labelledby="titulo-ultimas">
            <header className="painel__cabecalho">
              <div>
                <h2 id="titulo-ultimas" className="painel__titulo">
                  Últimas transações
                </h2>
                <p className="painel__descricao">Movimentações mais recentes de {rotuloMes(mes, true)}</p>
              </div>
              <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => irPara('transacoes')}>
                Ver todas
              </button>
            </header>

            {resumo.ultimas.length === 0 ? (
              <Vazio titulo="Nenhuma transação neste mês" descricao="Adicione sua primeira transação na aba Transações.">
                <button type="button" className="botao botao--primario" onClick={() => irPara('transacoes')}>
                  Ir para transações
                </button>
              </Vazio>
            ) : (
              <ul className="lista-ultimas">
                {resumo.ultimas.map((t) => {
                  const cat = resumo.categorias.find((c) => String(c.id) === String(t.categoria_id))
                  return (
                    <li key={t.id} className="lista-ultimas__item">
                      <span className="ponto-categoria" style={{ background: cat?.cor || t.cor || '#64748b' }} aria-hidden="true" />
                      <div className="lista-ultimas__info">
                        <span className="lista-ultimas__descricao">{t.descricao}</span>
                        <span className="lista-ultimas__meta">
                          {dataBR(t.data)} · {cat?.nome || t.categoria || 'Sem categoria'}
                        </span>
                      </div>
                      <span className={`valor ${t.tipo === 'receita' ? 'valor--receita' : 'valor--despesa'}`}>
                        {t.tipo === 'receita' ? '+' : '−'} {brl(t.valor)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
