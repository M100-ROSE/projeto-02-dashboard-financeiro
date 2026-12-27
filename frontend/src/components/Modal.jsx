import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Diálogo modal acessível: foco preso, Esc fecha, clique no fundo fecha, restaura o foco ao sair. */
export default function Modal({ titulo, descricao, aoFechar, children, largura = '520px' }) {
  const refDialogo = useRef(null)
  const refAnterior = useRef(null)
  const refFechar = useRef(aoFechar)
  refFechar.current = aoFechar
  const idTitulo = useId()
  const idDescricao = useId()

  useEffect(() => {
    const aoFechar = () => refFechar.current?.()
    refAnterior.current = document.activeElement
    const el = refDialogo.current
    const primeiro = el?.querySelector('input:not([type="hidden"]), select, textarea') || el?.querySelector(FOCAVEIS)
    if (primeiro) window.setTimeout(() => primeiro.focus(), 0)

    function aoTeclar(e) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        aoFechar()
        return
      }
      if (e.key !== 'Tab' || !el) return
      const itens = [...el.querySelectorAll(FOCAVEIS)].filter((n) => n.offsetParent !== null)
      if (!itens.length) return
      const primeiroItem = itens[0]
      const ultimoItem = itens[itens.length - 1]
      if (e.shiftKey && (document.activeElement === primeiroItem || !el.contains(document.activeElement))) {
        e.preventDefault()
        ultimoItem.focus()
      } else if (!e.shiftKey && document.activeElement === ultimoItem) {
        e.preventDefault()
        primeiroItem.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar, true)
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', aoTeclar, true)
      document.body.style.overflow = overflowAnterior
      const anterior = refAnterior.current
      if (anterior && typeof anterior.focus === 'function' && document.contains(anterior)) anterior.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      className="modal-fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) refFechar.current?.()
      }}
    >
      <div
        ref={refDialogo}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={descricao ? idDescricao : undefined}
        style={{ maxWidth: largura }}
      >
        <header className="modal__cabecalho">
          <div>
            <h2 id={idTitulo} className="modal__titulo">
              {titulo}
            </h2>
            {descricao && (
              <p id={idDescricao} className="modal__descricao">
                {descricao}
              </p>
            )}
          </div>
          <button type="button" className="botao-icone" aria-label="Fechar janela" onClick={aoFechar}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </header>
        <div className="modal__corpo">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
