import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const Ctx = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const seq = useRef(0)

  const remover = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  const adicionar = useCallback(
    (tipo, mensagem) => {
      seq.current += 1
      const id = seq.current
      setToasts((t) => [...t.slice(-2), { id, tipo, mensagem }])
      window.setTimeout(() => remover(id), 4500)
    },
    [remover],
  )

  const valor = useMemo(
    () => ({
      sucesso: (m) => adicionar('sucesso', m),
      erro: (m) => adicionar('erro', m),
      info: (m) => adicionar('info', m),
    }),
    [adicionar],
  )

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tipo}`}>
            <span>{t.mensagem}</span>
            <button type="button" className="toast__fechar" aria-label="Fechar notificação" onClick={() => remover(t.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}
