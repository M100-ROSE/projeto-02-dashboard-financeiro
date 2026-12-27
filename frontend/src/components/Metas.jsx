import { useMemo, useState } from 'react'
import { api } from '../api'
import { useAcao, useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { brl, dataBR, formatarNumeroInput, parseValor } from '../utils/format'
import { AvisoErro, BarraProgresso, Carregando, ErroEstado, Vazio } from './Estado'
import Modal from './Modal'

function FormMeta({ salvando, erro, aoSalvar, aoCancelar }) {
  const [nome, setNome] = useState('')
  const [valorAlvo, setValorAlvo] = useState('')
  const [valorInicial, setValorInicial] = useState('')
  const [prazo, setPrazo] = useState('')
  const [erros, setErros] = useState({})

  function validar() {
    const e = {}
    if (!nome.trim()) e.nome = 'Informe o nome da meta.'
    const alvo = parseValor(valorAlvo)
    if (!Number.isFinite(alvo) || alvo <= 0) e.valor_alvo = 'Informe um valor maior que zero.'
    const inicial = valorInicial.trim() === '' ? 0 : parseValor(valorInicial)
    if (!Number.isFinite(inicial) || inicial < 0) e.valor_inicial = 'Valor inicial inválido.'
    else if (Number.isFinite(alvo) && inicial > alvo) e.valor_inicial = 'O valor inicial não pode ser maior que a meta.'
    setErros(e)
    return Object.keys(e).length === 0
  }

  function enviar(ev) {
    ev.preventDefault()
    if (salvando) return
    if (!validar()) return
    aoSalvar({
      nome: nome.trim(),
      valor_alvo: Math.round(parseValor(valorAlvo) * 100) / 100,
      valor_atual: valorInicial.trim() === '' ? 0 : Math.round(parseValor(valorInicial) * 100) / 100,
      prazo: prazo || null,
    })
  }

  return (
    <form className="form" onSubmit={enviar} noValidate>
      <div className="campo">
        <label htmlFor="meta-nome">Nome da meta</label>
        <input
          id="meta-nome"
          type="text"
          value={nome}
          maxLength={80}
          placeholder="Ex.: Reserva de emergência, Viagem…"
          onChange={(e) => {
            setNome(e.target.value)
            if (erros.nome) setErros((x) => ({ ...x, nome: undefined }))
          }}
          aria-invalid={Boolean(erros.nome)}
          aria-describedby={erros.nome ? 'meta-nome-erro' : undefined}
          required
        />
        {erros.nome && (
          <small id="meta-nome-erro" className="campo__erro">
            {erros.nome}
          </small>
        )}
      </div>

      <div className="form__linha">
        <div className="campo">
          <label htmlFor="meta-alvo">Valor da meta (R$)</label>
          <input
            id="meta-alvo"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={valorAlvo}
            placeholder="0,00"
            onChange={(e) => {
              setValorAlvo(e.target.value)
              if (erros.valor_alvo) setErros((x) => ({ ...x, valor_alvo: undefined }))
            }}
            aria-invalid={Boolean(erros.valor_alvo)}
            aria-describedby={erros.valor_alvo ? 'meta-alvo-erro' : undefined}
            required
          />
          {erros.valor_alvo && (
            <small id="meta-alvo-erro" className="campo__erro">
              {erros.valor_alvo}
            </small>
          )}
        </div>
        <div className="campo">
          <label htmlFor="meta-inicial">Já guardado (opcional)</label>
          <input
            id="meta-inicial"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={valorInicial}
            placeholder="0,00"
            onChange={(e) => {
              setValorInicial(e.target.value)
              if (erros.valor_inicial) setErros((x) => ({ ...x, valor_inicial: undefined }))
            }}
            aria-invalid={Boolean(erros.valor_inicial)}
            aria-describedby={erros.valor_inicial ? 'meta-inicial-erro' : undefined}
          />
          {erros.valor_inicial && (
            <small id="meta-inicial-erro" className="campo__erro">
              {erros.valor_inicial}
            </small>
          )}
        </div>
      </div>

      <div className="campo">
        <label htmlFor="meta-prazo">Prazo (opcional)</label>
        <input id="meta-prazo" type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
      </div>

      <AvisoErro erro={erro} />

      <div className="form__acoes">
        <button type="button" className="botao botao--secundario" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="botao botao--primario" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Criar meta'}
        </button>
      </div>
    </form>
  )
}

function FormDeposito({ meta, salvando, erro, aoDepositar, aoCancelar }) {
  const [valor, setValor] = useState('')
  const [erroCampo, setErroCampo] = useState('')
  const falta = Math.max(0, meta.valor_alvo - meta.valor_atual)

  function enviar(ev) {
    ev.preventDefault()
    if (salvando) return
    const v = parseValor(valor)
    if (!Number.isFinite(v) || v <= 0) {
      setErroCampo('Informe um valor maior que zero.')
      return
    }
    setErroCampo('')
    aoDepositar(Math.round(v * 100) / 100)
  }

  return (
    <form className="form" onSubmit={enviar} noValidate>
      <p className="deposito__resumo">
        Guardado até agora: <strong>{brl(meta.valor_atual)}</strong> de <strong>{brl(meta.valor_alvo)}</strong>.
        {falta > 0 ? ` Faltam ${brl(falta)} para concluir a meta.` : ' Meta concluída! 🎉'}
      </p>

      <div className="campo">
        <label htmlFor="deposito-valor">Valor do depósito (R$)</label>
        <input
          id="deposito-valor"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={valor}
          placeholder="0,00"
          onChange={(e) => {
            setValor(e.target.value)
            if (erroCampo) setErroCampo('')
          }}
          aria-invalid={Boolean(erroCampo)}
          aria-describedby={erroCampo ? 'deposito-valor-erro' : 'deposito-valor-dica'}
          required
        />
        {erroCampo ? (
          <small id="deposito-valor-erro" className="campo__erro">
            {erroCampo}
          </small>
        ) : (
          <small id="deposito-valor-dica" className="campo__dica">
            O valor é somado ao total já guardado nesta meta.
          </small>
        )}
      </div>

      <AvisoErro erro={erro} />

      <div className="form__acoes">
        <button type="button" className="botao botao--secundario" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="botao botao--primario" disabled={salvando}>
          {salvando ? 'Depositando…' : 'Depositar'}
        </button>
      </div>
    </form>
  )
}

export default function Metas() {
  const toast = useToast()
  const [modal, setModal] = useState(null) // null | { tipo: 'nova' } | { tipo: 'deposito', meta }
  const [confirmandoId, setConfirmandoId] = useState(null)
  const [removendoId, setRemovendoId] = useState(null)
  const acao = useAcao()

  const { data: metas, carregando, erro, recarregar } = useAsync(() => api.metas.list(), [])

  const totais = useMemo(() => {
    const lista = metas || []
    const alvo = lista.reduce((s, m) => s + m.valor_alvo, 0)
    const atual = lista.reduce((s, m) => s + m.valor_atual, 0)
    return { alvo, atual, percentual: alvo > 0 ? Math.round((atual / alvo) * 100) : 0, concluidas: lista.filter((m) => m.valor_atual >= m.valor_alvo && m.valor_alvo > 0).length }
  }, [metas])

  function fecharModal() {
    if (acao.executando) return
    setModal(null)
    acao.limparErro()
  }

  function abrirNova() {
    acao.limparErro()
    setModal({ tipo: 'nova' })
  }

  function abrirDeposito(meta) {
    acao.limparErro()
    setModal({ tipo: 'deposito', meta })
  }

  async function criar(payload) {
    const r = await acao.executar(() => api.metas.create(payload))
    if (r.ok) {
      toast.sucesso('Meta criada.')
      setModal(null)
      recarregar()
    }
  }

  async function depositar(valor) {
    const meta = modal?.meta
    if (!meta) return
    const r = await acao.executar(() => api.metas.deposito(meta.id, valor))
    if (r.ok) {
      toast.sucesso(`Depósito de ${brl(valor)} registrado em "${meta.nome}".`)
      setModal(null)
      recarregar()
    }
  }

  async function excluir(meta) {
    setRemovendoId(meta.id)
    try {
      await api.metas.remove(meta.id)
      toast.sucesso('Meta excluída.')
      setConfirmandoId(null)
      recarregar()
    } catch (e) {
      toast.erro(e?.message || 'Não foi possível excluir a meta.')
    } finally {
      setRemovendoId(null)
    }
  }

  const lista = metas || []

  return (
    <div className="pagina">
      <div className="pagina__cabecalho">
        <div>
          <h1 className="pagina__titulo">Metas</h1>
          <p className="pagina__subtitulo">Planeje seus objetivos e registre depósitos para acompanhar o progresso</p>
        </div>
        <button type="button" className="botao botao--primario" onClick={abrirNova}>
          + Nova meta
        </button>
      </div>

      {carregando && !metas && <Carregando texto="Carregando metas…" />}
      {!metas && erro && !carregando && <ErroEstado erro={erro} aoTentar={recarregar} />}

      {metas && (
        <>
          {erro && <ErroEstado erro={erro} aoTentar={recarregar} titulo="Não foi possível atualizar as metas" />}

          {lista.length === 0 ? (
            <section className="painel">
              <Vazio titulo="Nenhuma meta cadastrada" descricao="Crie uma meta — como uma reserva de emergência ou uma viagem — e acompanhe o progresso.">
                <button type="button" className="botao botao--primario" onClick={abrirNova}>
                  + Criar primeira meta
                </button>
              </Vazio>
            </section>
          ) : (
            <>
              <section className="painel painel--total-metas" aria-label="Progresso geral das metas">
                <div className="total-metas__texto">
                  <p className="total-metas__valor">
                    {brl(totais.atual)} <span>de {brl(totais.alvo)}</span>
                  </p>
                  <p className="painel__descricao">
                    {totais.percentual}% do total planejado · {totais.concluidas} de {lista.length} meta{lista.length === 1 ? '' : 's'} concluída{totais.concluidas === 1 ? '' : 's'}
                  </p>
                </div>
                <BarraProgresso valor={totais.atual} maximo={Math.max(totais.alvo, 1)} rotulo="progresso geral das metas" cor="var(--primaria)" />
              </section>

              <ul className="metas-lista">
                {lista.map((m) => {
                  const pctReal = m.valor_alvo > 0 ? Math.round((m.valor_atual / m.valor_alvo) * 100) : 0
                  const concluida = m.valor_atual >= m.valor_alvo && m.valor_alvo > 0
                  const falta = Math.max(0, m.valor_alvo - m.valor_atual)
                  return (
                    <li key={m.id} className={`meta-card ${concluida ? 'meta-card--concluida' : ''}`}>
                      <div className="meta-card__topo">
                        <h3 className="meta-card__nome">{m.nome}</h3>
                        <span className={`badge ${concluida ? 'badge--ok' : 'badge--meta'}`}>{concluida ? 'Concluída' : `${pctReal}%`}</span>
                      </div>

                      <p className="meta-card__valores">
                        <strong>{brl(m.valor_atual)}</strong>
                        <span> de {brl(m.valor_alvo)}</span>
                      </p>

                      <BarraProgresso valor={m.valor_atual} maximo={Math.max(m.valor_alvo, 1)} rotulo={`meta ${m.nome}`} cor={concluida ? 'var(--ok)' : 'var(--primaria)'} />

                      <p className="meta-card__falta">
                        {concluida ? 'Objetivo alcançado! Você pode continuar depositando se quiser.' : `Faltam ${brl(falta)}`}
                        {m.prazo ? ` · Prazo: ${dataBR(m.prazo)}` : ''}
                      </p>

                      <div className="meta-card__acoes">
                        {confirmandoId === m.id ? (
                          <span className="confirmar" role="group" aria-label={`Confirmar exclusão da meta ${m.nome}`}>
                            <span className="confirmar__texto">Excluir meta?</span>
                            <button type="button" className="botao botao--perigo botao--pequeno" onClick={() => excluir(m)} disabled={removendoId === m.id}>
                              {removendoId === m.id ? 'Excluindo…' : 'Sim, excluir'}
                            </button>
                            <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => setConfirmandoId(null)} disabled={removendoId === m.id}>
                              Cancelar
                            </button>
                          </span>
                        ) : (
                          <>
                            <button type="button" className="botao botao--primario botao--pequeno" onClick={() => abrirDeposito(m)} aria-label={`Depositar na meta ${m.nome}`}>
                              Depositar
                            </button>
                            <button type="button" className="botao botao--fantasma botao--pequeno botao--perigo-texto" onClick={() => setConfirmandoId(m.id)} aria-label={`Excluir meta ${m.nome}`}>
                              Excluir
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}

      {modal?.tipo === 'nova' && (
        <Modal titulo="Nova meta" descricao="Defina quanto quer guardar e, se quiser, um prazo." aoFechar={fecharModal}>
          <FormMeta salvando={acao.executando} erro={acao.erro} aoSalvar={criar} aoCancelar={fecharModal} />
        </Modal>
      )}

      {modal?.tipo === 'deposito' && (
        <Modal titulo="Registrar depósito" descricao={modal.meta.nome} aoFechar={fecharModal} largura="460px">
          <FormDeposito key={modal.meta.id} meta={modal.meta} salvando={acao.executando} erro={acao.erro} aoDepositar={depositar} aoCancelar={fecharModal} />
        </Modal>
      )}
    </div>
  )
}
