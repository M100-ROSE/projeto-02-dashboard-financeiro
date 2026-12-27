export function Carregando({ texto = 'Carregando…' }) {
  return (
    <div className="estado estado--carregando" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  )
}

export function ErroEstado({ erro, aoTentar, titulo = 'Não foi possível carregar os dados' }) {
  const detalhe = erro?.message || 'Ocorreu um erro inesperado.'
  return (
    <div className="estado estado--erro" role="alert">
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
      <div>
        <strong>{titulo}</strong>
        <p>{detalhe}</p>
      </div>
      {aoTentar && (
        <button type="button" className="botao botao--secundario" onClick={aoTentar}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}

export function Vazio({ titulo, descricao, children }) {
  return (
    <div className="estado estado--vazio">
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" focusable="false">
        <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3.5 10h17M8 15h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
      <strong>{titulo}</strong>
      {descricao && <p>{descricao}</p>}
      {children}
    </div>
  )
}

export function AvisoErro({ erro }) {
  if (!erro) return null
  return (
    <p className="aviso-erro" role="alert">
      {erro.message || 'Ocorreu um erro.'}
    </p>
  )
}

export function BarraProgresso({ valor, maximo, rotulo, cor, excedido = false }) {
  const total = Number(maximo) > 0 ? Number(maximo) : 0
  const atual = Math.max(0, Number(valor) || 0)
  const pctReal = total > 0 ? (atual / total) * 100 : 0
  const pctVisual = Math.min(100, Math.round(pctReal))
  return (
    <div
      className={`progresso ${excedido ? 'progresso--excedido' : ''}`}
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={total || 100}
      aria-valuenow={Math.min(atual, total || 100)}
      aria-valuetext={`${Math.round(pctReal)}% ${rotulo ? `de ${rotulo}` : ''}`}
    >
      <span className="progresso__preenchimento" style={{ width: `${pctVisual}%`, background: cor }} />
    </div>
  )
}
