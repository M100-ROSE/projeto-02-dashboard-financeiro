import { useMemo, useState } from 'react'
import { api } from '../api'
import { useAcao, useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { brl, dataBR, formatarNumeroInput, hojeISO, mesAtual, opcoesMeses, parseValor, rotuloMes } from '../utils/format'
import { AvisoErro, Carregando, ErroEstado, Vazio } from './Estado'
import Modal from './Modal'

const FILTROS_INICIAIS = { mes: mesAtual(), tipo: '', categoria_id: '' }

function FormTransacao({ transacao, categorias, salvando, erro, aoSalvar, aoCancelar }) {
  const [tipo, setTipo] = useState(transacao?.tipo || 'despesa')
  const [descricao, setDescricao] = useState(transacao?.descricao || '')
  const [valor, setValor] = useState(transacao ? formatarNumeroInput(transacao.valor) : '')
  const [categoriaId, setCategoriaId] = useState(transacao?.categoria_id != null ? String(transacao.categoria_id) : '')
  const [data, setData] = useState(transacao?.data || hojeISO())
  const [erros, setErros] = useState({})

  const categoriasDoTipo = useMemo(() => categorias.filter((c) => c.tipo === tipo), [categorias, tipo])

  function mudarTipo(novo) {
    setTipo(novo)
    const atual = categorias.find((c) => String(c.id) === categoriaId)
    if (atual && atual.tipo !== novo) setCategoriaId('')
    setErros((e) => ({ ...e, categoria_id: undefined }))
  }

  function validar() {
    const e = {}
    if (!descricao.trim()) e.descricao = 'Informe a descrição.'
    const v = parseValor(valor)
    if (!Number.isFinite(v) || v <= 0) e.valor = 'Informe um valor maior que zero.'
    if (!categoriaId) e.categoria_id = 'Selecione uma categoria.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) e.data = 'Informe a data.'
    setErros(e)
    return Object.keys(e).length === 0
  }

  function enviar(ev) {
    ev.preventDefault()
    if (salvando) return
    if (!validar()) return
    aoSalvar({
      descricao: descricao.trim(),
      valor: Math.round(parseValor(valor) * 100) / 100,
      tipo,
      categoria_id: Number(categoriaId),
      data,
    })
  }

  return (
    <form className="form" onSubmit={enviar} noValidate>
      <fieldset className="campo campo--fieldset">
        <legend>Tipo</legend>
        <div className="segmentado" role="radiogroup" aria-label="Tipo da transação">
          {[
            { v: 'despesa', r: 'Despesa' },
            { v: 'receita', r: 'Receita' },
          ].map((op) => (
            <label key={op.v} className={`segmentado__opcao ${tipo === op.v ? `segmentado__opcao--${op.v}` : ''}`}>
              <input type="radio" name="tipo" value={op.v} checked={tipo === op.v} onChange={() => mudarTipo(op.v)} />
              <span>{op.r}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="campo">
        <label htmlFor="tx-descricao">Descrição</label>
        <input
          id="tx-descricao"
          type="text"
          value={descricao}
          maxLength={120}
          placeholder="Ex.: Supermercado, Salário, Aluguel"
          onChange={(e) => {
            setDescricao(e.target.value)
            if (erros.descricao) setErros((x) => ({ ...x, descricao: undefined }))
          }}
          aria-invalid={Boolean(erros.descricao)}
          aria-describedby={erros.descricao ? 'tx-descricao-erro' : undefined}
          required
        />
        {erros.descricao && (
          <small id="tx-descricao-erro" className="campo__erro">
            {erros.descricao}
          </small>
        )}
      </div>

      <div className="form__linha">
        <div className="campo">
          <label htmlFor="tx-valor">Valor (R$)</label>
          <input
            id="tx-valor"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={valor}
            placeholder="0,00"
            onChange={(e) => {
              setValor(e.target.value)
              if (erros.valor) setErros((x) => ({ ...x, valor: undefined }))
            }}
            aria-invalid={Boolean(erros.valor)}
            aria-describedby={erros.valor ? 'tx-valor-erro' : undefined}
            required
          />
          {erros.valor && (
            <small id="tx-valor-erro" className="campo__erro">
              {erros.valor}
            </small>
          )}
        </div>

        <div className="campo">
          <label htmlFor="tx-data">Data</label>
          <input
            id="tx-data"
            type="date"
            value={data}
            max="2100-12-31"
            onChange={(e) => {
              setData(e.target.value)
              if (erros.data) setErros((x) => ({ ...x, data: undefined }))
            }}
            aria-invalid={Boolean(erros.data)}
            aria-describedby={erros.data ? 'tx-data-erro' : undefined}
            required
          />
          {erros.data && (
            <small id="tx-data-erro" className="campo__erro">
              {erros.data}
            </small>
          )}
        </div>
      </div>

      <div className="campo">
        <label htmlFor="tx-categoria">Categoria</label>
        <select
          id="tx-categoria"
          value={categoriaId}
          onChange={(e) => {
            setCategoriaId(e.target.value)
            if (erros.categoria_id) setErros((x) => ({ ...x, categoria_id: undefined }))
          }}
          aria-invalid={Boolean(erros.categoria_id)}
          aria-describedby={erros.categoria_id ? 'tx-categoria-erro' : undefined}
          required
        >
          <option value="">Selecione…</option>
          {categoriasDoTipo.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.nome}
            </option>
          ))}
        </select>
        {categoriasDoTipo.length === 0 && (
          <small className="campo__dica">Nenhuma categoria de {tipo} cadastrada. Crie uma na aba Categorias.</small>
        )}
        {erros.categoria_id && (
          <small id="tx-categoria-erro" className="campo__erro">
            {erros.categoria_id}
          </small>
        )}
      </div>

      <AvisoErro erro={erro} />

      <div className="form__acoes">
        <button type="button" className="botao botao--secundario" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="botao botao--primario" disabled={salvando}>
          {salvando ? 'Salvando…' : transacao ? 'Salvar alterações' : 'Adicionar transação'}
        </button>
      </div>
    </form>
  )
}

export default function Transacoes({ mesInicial }) {
  const toast = useToast()
  const [filtros, setFiltros] = useState(() => ({ ...FILTROS_INICIAIS, mes: mesInicial || mesAtual() }))
  const [modal, setModal] = useState(null) // null | { transacao: null | objeto }
  const [confirmandoId, setConfirmandoId] = useState(null)
  const [removendoId, setRemovendoId] = useState(null)
  const acao = useAcao()

  const { data, carregando, erro, recarregar } = useAsync(async () => {
    const [transacoes, categorias] = await Promise.all([api.transacoes.list(filtros), api.categorias.list()])
    return { transacoes, categorias }
  }, [filtros.mes, filtros.tipo, filtros.categoria_id])

  const categorias = data?.categorias || []

  // filtro no cliente também (garante o resultado mesmo se a API ignorar parâmetros)
  const lista = useMemo(() => {
    const todas = data?.transacoes || []
    return todas
      .filter((t) => !filtros.mes || String(t.data || '').startsWith(filtros.mes))
      .filter((t) => !filtros.tipo || t.tipo === filtros.tipo)
      .filter((t) => !filtros.categoria_id || String(t.categoria_id) === String(filtros.categoria_id))
      .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))
  }, [data, filtros])

  const totais = useMemo(() => {
    const receitas = lista.filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor, 0)
    const despesas = lista.filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valor, 0)
    return { receitas, despesas, saldo: receitas - despesas }
  }, [lista])

  const meses = useMemo(() => {
    const ops = opcoesMeses()
    if (filtros.mes && !ops.includes(filtros.mes)) ops.unshift(filtros.mes)
    return ops
  }, [filtros.mes])

  const temFiltro = Boolean(filtros.mes || filtros.tipo || filtros.categoria_id)
  const nomeCategoria = (t) => categorias.find((c) => String(c.id) === String(t.categoria_id))?.nome || t.categoria || 'Sem categoria'
  const corCategoria = (t) => categorias.find((c) => String(c.id) === String(t.categoria_id))?.cor || t.cor || '#64748b'

  function abrirNova() {
    acao.limparErro()
    setModal({ transacao: null })
  }
  function abrirEdicao(t) {
    acao.limparErro()
    setModal({ transacao: t })
  }
  function fecharModal() {
    if (acao.executando) return
    setModal(null)
    acao.limparErro()
  }

  async function salvar(payload) {
    const editando = modal?.transacao
    const r = await acao.executar(() => (editando ? api.transacoes.update(editando.id, payload) : api.transacoes.create(payload)))
    if (r.ok) {
      toast.sucesso(editando ? 'Transação atualizada.' : 'Transação adicionada.')
      setModal(null)
      recarregar()
    }
  }

  async function excluir(t) {
    setRemovendoId(t.id)
    try {
      await api.transacoes.remove(t.id)
      toast.sucesso('Transação excluída.')
      setConfirmandoId(null)
      recarregar()
    } catch (e) {
      toast.erro(e?.message || 'Não foi possível excluir a transação.')
    } finally {
      setRemovendoId(null)
    }
  }

  function limparFiltros() {
    setFiltros({ mes: '', tipo: '', categoria_id: '' })
  }

  return (
    <div className="pagina">
      <div className="pagina__cabecalho">
        <div>
          <h1 className="pagina__titulo">Transações</h1>
          <p className="pagina__subtitulo">Registre, filtre e edite suas receitas e despesas</p>
        </div>
        <button type="button" className="botao botao--primario" onClick={abrirNova} disabled={categorias.length === 0 && Boolean(data)}>
          + Nova transação
        </button>
      </div>

      <section className="painel" aria-label="Filtros">
        <div className="filtros">
          <div className="campo">
            <label htmlFor="filtro-mes">Mês</label>
            <select id="filtro-mes" value={filtros.mes} onChange={(e) => setFiltros((f) => ({ ...f, mes: e.target.value }))}>
              <option value="">Todos os meses</option>
              {meses.map((m) => (
                <option key={m} value={m}>
                  {rotuloMes(m, true)}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="filtro-tipo">Tipo</label>
            <select
              id="filtro-tipo"
              value={filtros.tipo}
              onChange={(e) =>
                setFiltros((f) => {
                  const novoTipo = e.target.value
                  const cat = categorias.find((c) => String(c.id) === String(f.categoria_id))
                  return { ...f, tipo: novoTipo, categoria_id: cat && novoTipo && cat.tipo !== novoTipo ? '' : f.categoria_id }
                })
              }
            >
              <option value="">Todos</option>
              <option value="receita">Receitas</option>
              <option value="despesa">Despesas</option>
            </select>
          </div>
          <div className="campo">
            <label htmlFor="filtro-categoria">Categoria</label>
            <select id="filtro-categoria" value={filtros.categoria_id} onChange={(e) => setFiltros((f) => ({ ...f, categoria_id: e.target.value }))}>
              <option value="">Todas</option>
              {categorias
                .filter((c) => !filtros.tipo || c.tipo === filtros.tipo)
                .map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </div>
          {temFiltro && (
            <button type="button" className="botao botao--link filtros__limpar" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>
      </section>

      <section className="painel" aria-labelledby="titulo-lista-transacoes">
        <header className="painel__cabecalho">
          <div>
            <h2 id="titulo-lista-transacoes" className="painel__titulo">
              {filtros.mes ? `Transações de ${rotuloMes(filtros.mes, true)}` : 'Todas as transações'}
            </h2>
            <p className="painel__descricao" aria-live="polite">
              {carregando && !data
                ? 'Carregando…'
                : `${lista.length} transaç${lista.length === 1 ? 'ão' : 'ões'} · Receitas ${brl(totais.receitas)} · Despesas ${brl(totais.despesas)} · Saldo ${brl(totais.saldo)}`}
            </p>
          </div>
        </header>

        {carregando && !data && <Carregando texto="Carregando transações…" />}

        {!data && erro && !carregando && <ErroEstado erro={erro} aoTentar={recarregar} />}

        {data && (
          <>
            {erro && <ErroEstado erro={erro} aoTentar={recarregar} titulo="Não foi possível atualizar a lista" />}

            {lista.length === 0 ? (
              <Vazio
                titulo={temFiltro ? 'Nenhuma transação encontrada' : 'Você ainda não tem transações'}
                descricao={
                  temFiltro
                    ? 'Tente ajustar ou limpar os filtros para ver mais resultados.'
                    : 'Adicione sua primeira receita ou despesa para começar a acompanhar suas finanças.'
                }
              >
                {temFiltro ? (
                  <button type="button" className="botao botao--secundario" onClick={limparFiltros}>
                    Limpar filtros
                  </button>
                ) : (
                  <button type="button" className="botao botao--primario" onClick={abrirNova}>
                    + Nova transação
                  </button>
                )}
              </Vazio>
            ) : (
              <div className="tabela-envoltorio">
                <table className="tabela">
                  <caption className="sr-only">Lista de transações com data, descrição, categoria, tipo, valor e ações</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Descrição</th>
                      <th scope="col">Categoria</th>
                      <th scope="col">Tipo</th>
                      <th scope="col" className="tabela__num">
                        Valor
                      </th>
                      <th scope="col" className="tabela__acoes">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((t) => (
                      <tr key={t.id}>
                        <td data-rotulo="Data" className="tabela__data">
                          {dataBR(t.data)}
                        </td>
                        <td data-rotulo="Descrição" className="tabela__descricao">
                          {t.descricao}
                        </td>
                        <td data-rotulo="Categoria">
                          <span className="etiqueta-categoria">
                            <i style={{ background: corCategoria(t) }} aria-hidden="true" />
                            {nomeCategoria(t)}
                          </span>
                        </td>
                        <td data-rotulo="Tipo">
                          <span className={`badge badge--${t.tipo}`}>{t.tipo === 'receita' ? 'Receita' : 'Despesa'}</span>
                        </td>
                        <td data-rotulo="Valor" className={`tabela__num valor ${t.tipo === 'receita' ? 'valor--receita' : 'valor--despesa'}`}>
                          {t.tipo === 'receita' ? '+' : '−'} {brl(t.valor)}
                        </td>
                        <td data-rotulo="Ações" className="tabela__acoes">
                          {confirmandoId === t.id ? (
                            <span className="confirmar" role="group" aria-label={`Confirmar exclusão de ${t.descricao}`}>
                              <span className="confirmar__texto">Excluir?</span>
                              <button type="button" className="botao botao--perigo botao--pequeno" onClick={() => excluir(t)} disabled={removendoId === t.id}>
                                {removendoId === t.id ? 'Excluindo…' : 'Sim'}
                              </button>
                              <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => setConfirmandoId(null)} disabled={removendoId === t.id}>
                                Não
                              </button>
                            </span>
                          ) : (
                            <span className="acoes-linha">
                              <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => abrirEdicao(t)} aria-label={`Editar ${t.descricao}`}>
                                Editar
                              </button>
                              <button type="button" className="botao botao--fantasma botao--pequeno botao--perigo-texto" onClick={() => setConfirmandoId(t.id)} aria-label={`Excluir ${t.descricao}`}>
                                Excluir
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {modal && (
        <Modal
          titulo={modal.transacao ? 'Editar transação' : 'Nova transação'}
          descricao={modal.transacao ? 'Altere os dados e salve para atualizar o seu resumo.' : 'Preencha os dados da receita ou despesa.'}
          aoFechar={fecharModal}
        >
          <FormTransacao
            key={modal.transacao?.id ?? 'nova'}
            transacao={modal.transacao}
            categorias={categorias}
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
