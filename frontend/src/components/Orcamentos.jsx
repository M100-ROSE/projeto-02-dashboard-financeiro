import { useMemo, useState } from 'react'
import { api } from '../api'
import { useAcao, useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { brl, formatarNumeroInput, opcoesMeses, parseValor, rotuloMes } from '../utils/format'
import { AvisoErro, BarraProgresso, Carregando, ErroEstado, Vazio } from './Estado'
import Modal from './Modal'

function statusOrcamento(percentual) {
  if (percentual > 100) return { chave: 'excedido', rotulo: 'Limite excedido', cor: 'var(--perigo)' }
  if (percentual >= 75) return { chave: 'atencao', rotulo: 'Perto do limite', cor: 'var(--atencao)' }
  return { chave: 'ok', rotulo: 'Dentro do limite', cor: 'var(--ok)' }
}

function FormOrcamento({ orcamento, categorias, mesPadrao, salvando, erro, aoSalvar, aoCancelar }) {
  const opcoes = useMemo(() => categorias.filter((c) => c.tipo === 'despesa'), [categorias])
  const [categoriaId, setCategoriaId] = useState(orcamento?.categoria_id != null ? String(orcamento.categoria_id) : '')
  const [limite, setLimite] = useState(orcamento ? formatarNumeroInput(orcamento.limite) : '')
  const [mes, setMes] = useState(orcamento?.mes || mesPadrao)
  const [erros, setErros] = useState({})

  function validar() {
    const e = {}
    if (!categoriaId) e.categoria_id = 'Selecione a categoria.'
    const v = parseValor(limite)
    if (!Number.isFinite(v) || v <= 0) e.limite = 'Informe um limite maior que zero.'
    if (!/^\d{4}-\d{2}$/.test(mes)) e.mes = 'Informe o mês.'
    setErros(e)
    return Object.keys(e).length === 0
  }

  function enviar(ev) {
    ev.preventDefault()
    if (salvando) return
    if (!validar()) return
    aoSalvar({ categoria_id: Number(categoriaId), limite: Math.round(parseValor(limite) * 100) / 100, mes })
  }

  return (
    <form className="form" onSubmit={enviar} noValidate>
      <div className="campo">
        <label htmlFor="orc-categoria">Categoria (despesa)</label>
        <select
          id="orc-categoria"
          value={categoriaId}
          onChange={(e) => {
            setCategoriaId(e.target.value)
            if (erros.categoria_id) setErros((x) => ({ ...x, categoria_id: undefined }))
          }}
          aria-invalid={Boolean(erros.categoria_id)}
          aria-describedby={erros.categoria_id ? 'orc-categoria-erro' : undefined}
          required
        >
          <option value="">Selecione…</option>
          {opcoes.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.nome}
            </option>
          ))}
        </select>
        {erros.categoria_id && (
          <small id="orc-categoria-erro" className="campo__erro">
            {erros.categoria_id}
          </small>
        )}
      </div>

      <div className="form__linha">
        <div className="campo">
          <label htmlFor="orc-limite">Limite mensal (R$)</label>
          <input
            id="orc-limite"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={limite}
            placeholder="0,00"
            onChange={(e) => {
              setLimite(e.target.value)
              if (erros.limite) setErros((x) => ({ ...x, limite: undefined }))
            }}
            aria-invalid={Boolean(erros.limite)}
            aria-describedby={erros.limite ? 'orc-limite-erro' : undefined}
            required
          />
          {erros.limite && (
            <small id="orc-limite-erro" className="campo__erro">
              {erros.limite}
            </small>
          )}
        </div>
        <div className="campo">
          <label htmlFor="orc-mes">Mês de referência</label>
          <select id="orc-mes" value={mes} onChange={(e) => setMes(e.target.value)} aria-invalid={Boolean(erros.mes)} required>
            {opcoesMeses().map((m) => (
              <option key={m} value={m}>
                {rotuloMes(m, true)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <AvisoErro erro={erro} />

      <div className="form__acoes">
        <button type="button" className="botao botao--secundario" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="botao botao--primario" disabled={salvando}>
          {salvando ? 'Salvando…' : orcamento ? 'Salvar alterações' : 'Criar orçamento'}
        </button>
      </div>
    </form>
  )
}

export default function Orcamentos({ mes, setMes }) {
  const toast = useToast()
  const [modal, setModal] = useState(null) // null | { orcamento: null | obj }
  const [confirmandoId, setConfirmandoId] = useState(null)
  const [removendoId, setRemovendoId] = useState(null)
  const acao = useAcao()

  const { data, carregando, erro, recarregar } = useAsync(async () => {
    const [orcamentos, resumoApi, transacoes, categorias] = await Promise.all([
      api.orcamentos.list({ mes }),
      api.orcamentos.resumo(mes),
      api.transacoes.list({ mes }),
      api.categorias.list(),
    ])
    return { orcamentos, resumoApi, transacoes, categorias }
  }, [mes])

  const categorias = data?.categorias || []

  const orcamentos = useMemo(() => {
    if (!data) return []
    const { orcamentos: brutos, transacoes, categorias: cats } = data
    return brutos
      .filter((o) => !o.mes || o.mes === mes)
      .map((o) => {
        const cat = cats.find((c) => String(c.id) === String(o.categoria_id))
        const limite = Number(o.limite) || 0
        const gasto =
          o.gasto != null
            ? Number(o.gasto)
            : transacoes
                .filter((t) => t.tipo === 'despesa' && String(t.categoria_id) === String(o.categoria_id) && String(t.data || '').startsWith(mes))
                .reduce((s, t) => s + Number(t.valor || 0), 0)
        const percentual = limite > 0 ? Math.round((gasto / limite) * 100) : 0
        return { ...o, categoria: cat?.nome || o.categoria, cor: cat?.cor || o.cor || '#6366f1', limite, gasto, percentual }
      })
      .sort((a, b) => b.percentual - a.percentual)
  }, [data, mes])

  const totais = useMemo(() => {
    const limite = orcamentos.reduce((s, o) => s + o.limite, 0)
    const gasto = orcamentos.reduce((s, o) => s + o.gasto, 0)
    return {
      limite,
      gasto,
      disponivel: limite - gasto,
      percentual: limite > 0 ? Math.round((gasto / limite) * 100) : 0,
      excedidos: orcamentos.filter((o) => o.gasto > o.limite).length,
    }
  }, [orcamentos])

  const meses = useMemo(() => {
    const ops = opcoesMeses()
    return ops.includes(mes) ? ops : [mes, ...ops]
  }, [mes])

  function abrirNovo() {
    acao.limparErro()
    setModal({ orcamento: null })
  }
  function abrirEdicao(o) {
    acao.limparErro()
    setModal({ orcamento: o })
  }
  function fecharModal() {
    if (acao.executando) return
    setModal(null)
    acao.limparErro()
  }

  async function salvar(payload) {
    const editando = modal?.orcamento
    const r = await acao.executar(() => (editando ? api.orcamentos.update(editando.id, payload) : api.orcamentos.create(payload)))
    if (r.ok) {
      toast.sucesso(editando ? 'Orçamento atualizado.' : 'Orçamento criado.')
      setModal(null)
      if (payload.mes && payload.mes !== mes) setMes(payload.mes)
      recarregar()
    }
  }

  async function excluir(o) {
    setRemovendoId(o.id)
    try {
      await api.orcamentos.remove(o.id)
      toast.sucesso('Orçamento excluído.')
      setConfirmandoId(null)
      recarregar()
    } catch (e) {
      toast.erro(e?.message || 'Não foi possível excluir o orçamento.')
    } finally {
      setRemovendoId(null)
    }
  }

  const carregandoInicial = carregando && !data
  const statusGeral = statusOrcamento(totais.percentual)

  return (
    <div className="pagina">
      <div className="pagina__cabecalho">
        <div>
          <h1 className="pagina__titulo">Orçamentos</h1>
          <p className="pagina__subtitulo">Acompanhe quanto você gastou em relação ao limite de cada categoria</p>
        </div>
        <div className="pagina__acoes">
          <div className="campo campo--inline">
            <label htmlFor="orc-mes-pagina">Mês</label>
            <select id="orc-mes-pagina" value={mes} onChange={(e) => setMes(e.target.value)}>
              {meses.map((m) => (
                <option key={m} value={m}>
                  {rotuloMes(m, true)}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="botao botao--primario" onClick={abrirNovo}>
            + Novo orçamento
          </button>
        </div>
      </div>

      {carregandoInicial && <Carregando texto="Carregando orçamentos…" />}
      {!data && erro && !carregando && <ErroEstado erro={erro} aoTentar={recarregar} />}

      {data && (
        <>
          {erro && <ErroEstado erro={erro} aoTentar={recarregar} titulo="Não foi possível atualizar os orçamentos" />}

          <section className="cards-orcamento" aria-label={`Resumo dos orçamentos de ${rotuloMes(mes, true)}`}>
            <article className="mini-card">
              <h3 className="mini-card__rotulo">Total orçado</h3>
              <p className="mini-card__valor">{brl(totais.limite)}</p>
              <p className="mini-card__detalhe">{orcamentos.length} orçamento{orcamentos.length === 1 ? '' : 's'} em {rotuloMes(mes)}</p>
            </article>
            <article className="mini-card">
              <h3 className="mini-card__rotulo">Total gasto</h3>
              <p className="mini-card__valor">{brl(totais.gasto)}</p>
              <p className="mini-card__detalhe">{totais.percentual}% do total orçado</p>
            </article>
            <article className={`mini-card ${totais.disponivel < 0 ? 'mini-card--perigo' : ''}`}>
              <h3 className="mini-card__rotulo">{totais.disponivel < 0 ? 'Acima do orçamento' : 'Disponível'}</h3>
              <p className="mini-card__valor">{brl(Math.abs(totais.disponivel))}</p>
              <p className="mini-card__detalhe">
                {totais.excedidos > 0 ? `${totais.excedidos} categoria${totais.excedidos === 1 ? '' : 's'} com limite excedido` : 'Nenhum limite excedido'}
              </p>
            </article>
            <article className="mini-card mini-card--barra">
              <h3 className="mini-card__rotulo">Uso do orçamento</h3>
              <p className="mini-card__valor">{totais.percentual}%</p>
              <BarraProgresso valor={totais.gasto} maximo={Math.max(totais.limite, totais.gasto, 1)} rotulo="uso total do orçamento" cor={statusGeral.cor} excedido={totais.disponivel < 0} />
              <p className="mini-card__detalhe">{statusGeral.rotulo}</p>
            </article>
          </section>

          {orcamentos.length === 0 ? (
            <section className="painel">
              <Vazio titulo={`Nenhum orçamento em ${rotuloMes(mes, true)}`} descricao="Defina limites mensais por categoria para controlar melhor seus gastos.">
                <button type="button" className="botao botao--primario" onClick={abrirNovo}>
                  + Criar orçamento
                </button>
              </Vazio>
            </section>
          ) : (
            <ul className="orcamentos-lista">
              {orcamentos.map((o) => {
                const excedido = o.gasto > o.limite
                const st = statusOrcamento(o.percentual)
                const restante = o.limite - o.gasto
                return (
                  <li key={o.id} className={`orcamento orcamento--${st.chave}`}>
                    <div className="orcamento__topo">
                      <div className="orcamento__titulo">
                        <span className="ponto-categoria" style={{ background: o.cor }} aria-hidden="true" />
                        <h3>{o.categoria}</h3>
                      </div>
                      <span className={`badge badge--${st.chave === 'ok' ? 'ok' : st.chave === 'atencao' ? 'atencao' : 'excedido'}`}>
                        {o.percentual}% · {st.rotulo}
                      </span>
                    </div>

                    <BarraProgresso valor={o.gasto} maximo={o.limite} rotulo={`orçamento de ${o.categoria}`} cor={st.cor} excedido={excedido} />

                    <div className="orcamento__valores">
                      <span>
                        <strong>{brl(o.gasto)}</strong> de {brl(o.limite)}
                      </span>
                      <span className={excedido ? 'texto-perigo' : ''}>{excedido ? `Excedido em ${brl(-restante)}` : `Restam ${brl(restante)}`}</span>
                    </div>

                    <div className="orcamento__acoes">
                      {confirmandoId === o.id ? (
                        <span className="confirmar" role="group" aria-label={`Confirmar exclusão do orçamento de ${o.categoria}`}>
                          <span className="confirmar__texto">Excluir orçamento?</span>
                          <button type="button" className="botao botao--perigo botao--pequeno" onClick={() => excluir(o)} disabled={removendoId === o.id}>
                            {removendoId === o.id ? 'Excluindo…' : 'Sim, excluir'}
                          </button>
                          <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => setConfirmandoId(null)} disabled={removendoId === o.id}>
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <>
                          <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => abrirEdicao(o)} aria-label={`Editar orçamento de ${o.categoria}`}>
                            Editar
                          </button>
                          <button type="button" className="botao botao--fantasma botao--pequeno botao--perigo-texto" onClick={() => setConfirmandoId(o.id)} aria-label={`Excluir orçamento de ${o.categoria}`}>
                            Excluir
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      {modal && (
        <Modal
          titulo={modal.orcamento ? 'Editar orçamento' : 'Novo orçamento'}
          descricao="O gasto é calculado automaticamente pelas despesas da categoria no mês escolhido."
          aoFechar={fecharModal}
        >
          <FormOrcamento
            key={modal.orcamento?.id ?? 'novo'}
            orcamento={modal.orcamento}
            categorias={categorias}
            mesPadrao={mes}
            salvando={acao.executando}
            erro={acao.erro}
            aoSalvar={salvar}
            aoCancelar={fecharModal}
          />
        </Modal>
      )}
    </div>
  )
}
