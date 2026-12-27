import { useMemo, useState } from 'react'
import { api } from '../api'
import { useAcao, useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { CORES_CATEGORIA } from '../utils/format'
import { AvisoErro, Carregando, ErroEstado, Vazio } from './Estado'

const FORM_VAZIO = { id: null, nome: '', tipo: 'despesa', cor: CORES_CATEGORIA[1] }

export default function Categorias() {
  const toast = useToast()
  const [form, setForm] = useState(FORM_VAZIO)
  const [erroCampo, setErroCampo] = useState('')
  const [confirmandoId, setConfirmandoId] = useState(null)
  const [removendoId, setRemovendoId] = useState(null)
  const acao = useAcao()

  const { data, carregando, erro, recarregar } = useAsync(async () => {
    const [categorias, transacoes] = await Promise.all([api.categorias.list(), api.transacoes.list({})])
    return { categorias, transacoes }
  }, [])

  const categorias = data?.categorias || []

  const contagem = useMemo(() => {
    const m = new Map()
    ;(data?.transacoes || []).forEach((t) => {
      const k = String(t.categoria_id)
      m.set(k, (m.get(k) || 0) + 1)
    })
    return m
  }, [data])

  const receitas = categorias.filter((c) => c.tipo === 'receita')
  const despesas = categorias.filter((c) => c.tipo === 'despesa')

  function editar(c) {
    setForm({ id: c.id, nome: c.nome, tipo: c.tipo, cor: c.cor })
    setErroCampo('')
    acao.limparErro()
    const campo = document.getElementById('cat-nome')
    if (campo) campo.focus()
  }

  function cancelarEdicao() {
    setForm(FORM_VAZIO)
    setErroCampo('')
    acao.limparErro()
  }

  async function salvar(e) {
    e.preventDefault()
    if (acao.executando) return
    if (!form.nome.trim()) {
      setErroCampo('Informe o nome da categoria.')
      document.getElementById('cat-nome')?.focus()
      return
    }
    setErroCampo('')
    const payload = { nome: form.nome.trim(), tipo: form.tipo, cor: form.cor }
    const editando = form.id != null
    const r = await acao.executar(() => (editando ? api.categorias.update(form.id, payload) : api.categorias.create(payload)))
    if (r.ok) {
      toast.sucesso(editando ? 'Categoria atualizada.' : 'Categoria criada.')
      setForm(FORM_VAZIO)
      recarregar()
    }
  }

  async function excluir(c) {
    setRemovendoId(c.id)
    try {
      await api.categorias.remove(c.id)
      toast.sucesso('Categoria excluída.')
      setConfirmandoId(null)
      if (String(form.id) === String(c.id)) setForm(FORM_VAZIO)
      recarregar()
    } catch (err) {
      toast.erro(err?.message || 'Não foi possível excluir a categoria.')
      setConfirmandoId(null)
    } finally {
      setRemovendoId(null)
    }
  }

  function renderLista(titulo, itens, vazioTexto) {
    return (
      <section className="categorias__grupo" aria-label={titulo}>
        <h3 className="categorias__grupo-titulo">
          {titulo} <span className="contador">{itens.length}</span>
        </h3>
        {itens.length === 0 ? (
          <p className="categorias__vazio">{vazioTexto}</p>
        ) : (
          <ul className="categorias__lista">
            {itens.map((c) => (
              <li key={c.id} className="categoria-card" style={{ '--cor': c.cor }}>
                <span className="categoria-card__cor" aria-hidden="true" />
                <div className="categoria-card__info">
                  <span className="categoria-card__nome">{c.nome}</span>
                  <span className="categoria-card__meta">
                    {contagem.get(String(c.id)) || 0} transaç{contagem.get(String(c.id)) === 1 ? 'ão' : 'ões'}
                  </span>
                </div>
                {confirmandoId === c.id ? (
                  <span className="confirmar" role="group" aria-label={`Confirmar exclusão de ${c.nome}`}>
                    <button type="button" className="botao botao--perigo botao--pequeno" onClick={() => excluir(c)} disabled={removendoId === c.id}>
                      {removendoId === c.id ? 'Excluindo…' : 'Excluir'}
                    </button>
                    <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => setConfirmandoId(null)} disabled={removendoId === c.id}>
                      Cancelar
                    </button>
                  </span>
                ) : (
                  <span className="acoes-linha">
                    <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => editar(c)} aria-label={`Editar ${c.nome}`}>
                      Editar
                    </button>
                    <button type="button" className="botao botao--fantasma botao--pequeno botao--perigo-texto" onClick={() => setConfirmandoId(c.id)} aria-label={`Excluir ${c.nome}`}>
                      Excluir
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }

  return (
    <div className="pagina">
      <div className="pagina__cabecalho">
        <div>
          <h1 className="pagina__titulo">Categorias</h1>
          <p className="pagina__subtitulo">Organize suas receitas e despesas por categoria e cor</p>
        </div>
      </div>

      <div className="grid-duas-colunas">
        <section className="painel painel--form" aria-labelledby="titulo-form-categoria">
          <header className="painel__cabecalho">
            <h2 id="titulo-form-categoria" className="painel__titulo">
              {form.id != null ? 'Editar categoria' : 'Nova categoria'}
            </h2>
          </header>
          <form className="form" onSubmit={salvar} noValidate>
            <div className="campo">
              <label htmlFor="cat-nome">Nome</label>
              <input
                id="cat-nome"
                type="text"
                value={form.nome}
                maxLength={40}
                placeholder="Ex.: Alimentação, Salário…"
                onChange={(e) => {
                  setForm((f) => ({ ...f, nome: e.target.value }))
                  if (erroCampo) setErroCampo('')
                }}
                aria-invalid={Boolean(erroCampo)}
                aria-describedby={erroCampo ? 'cat-nome-erro' : undefined}
                required
              />
              {erroCampo && (
                <small id="cat-nome-erro" className="campo__erro">
                  {erroCampo}
                </small>
              )}
            </div>

            <fieldset className="campo campo--fieldset">
              <legend>Tipo</legend>
              <div className="segmentado">
                {[
                  { v: 'despesa', r: 'Despesa' },
                  { v: 'receita', r: 'Receita' },
                ].map((op) => (
                  <label key={op.v} className={`segmentado__opcao ${form.tipo === op.v ? `segmentado__opcao--${op.v}` : ''}`}>
                    <input type="radio" name="cat-tipo" value={op.v} checked={form.tipo === op.v} onChange={() => setForm((f) => ({ ...f, tipo: op.v }))} />
                    <span>{op.r}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="campo">
              <span className="campo__rotulo" id="cat-cor-rotulo">
                Cor
              </span>
              <div className="paleta" role="group" aria-labelledby="cat-cor-rotulo">
                {CORES_CATEGORIA.map((cor) => (
                  <button
                    key={cor}
                    type="button"
                    className={`paleta__cor ${form.cor.toLowerCase() === cor.toLowerCase() ? 'paleta__cor--ativa' : ''}`}
                    style={{ background: cor }}
                    onClick={() => setForm((f) => ({ ...f, cor }))}
                    aria-label={`Cor ${cor}`}
                    aria-pressed={form.cor.toLowerCase() === cor.toLowerCase()}
                  />
                ))}
                <label className="paleta__outra" title="Escolher outra cor">
                  <input type="color" value={form.cor} onChange={(e) => setForm((f) => ({ ...f, cor: e.target.value }))} aria-label="Escolher outra cor" />
                  <span aria-hidden="true">+</span>
                </label>
              </div>
            </div>

            <AvisoErro erro={acao.erro} />

            <div className="form__acoes">
              {form.id != null && (
                <button type="button" className="botao botao--secundario" onClick={cancelarEdicao} disabled={acao.executando}>
                  Cancelar
                </button>
              )}
              <button type="submit" className="botao botao--primario" disabled={acao.executando}>
                {acao.executando ? 'Salvando…' : form.id != null ? 'Salvar alterações' : 'Criar categoria'}
              </button>
            </div>
          </form>
        </section>

        <section className="painel" aria-labelledby="titulo-lista-categorias">
          <header className="painel__cabecalho">
            <div>
              <h2 id="titulo-lista-categorias" className="painel__titulo">
                Suas categorias
              </h2>
              <p className="painel__descricao">Categorias com transações vinculadas não podem ser excluídas.</p>
            </div>
          </header>

          {carregando && !data && <Carregando texto="Carregando categorias…" />}
          {!data && erro && !carregando && <ErroEstado erro={erro} aoTentar={recarregar} />}
          {data && categorias.length === 0 && <Vazio titulo="Nenhuma categoria cadastrada" descricao="Crie a primeira categoria usando o formulário ao lado." />}
          {data && categorias.length > 0 && (
            <>
              {erro && <ErroEstado erro={erro} aoTentar={recarregar} titulo="Não foi possível atualizar as categorias" />}
              {renderLista('Despesas', despesas, 'Nenhuma categoria de despesa.')}
              {renderLista('Receitas', receitas, 'Nenhuma categoria de receita.')}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
