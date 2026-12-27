import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Executa uma função assíncrona e expõe { data, carregando, erro, recarregar, setData }.
 * Reexecuta quando `deps` mudam. Ignora respostas fora de ordem.
 */
export function useAsync(fn, deps = [], { imediato = true } = {}) {
  const [estado, setEstado] = useState({ data: null, carregando: imediato, erro: null })
  const seq = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const executar = useCallback(async () => {
    const id = ++seq.current
    setEstado((e) => ({ ...e, carregando: true, erro: null }))
    try {
      const data = await fnRef.current()
      if (id === seq.current) setEstado({ data, carregando: false, erro: null })
      return { ok: true, data }
    } catch (erro) {
      if (id === seq.current) setEstado((prev) => ({ data: prev.data, carregando: false, erro }))
      return { ok: false, erro }
    }
  }, [])

  useEffect(() => {
    if (imediato) executar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const setData = useCallback((atualizador) => {
    setEstado((e) => ({ ...e, data: typeof atualizador === 'function' ? atualizador(e.data) : atualizador }))
  }, [])

  return { ...estado, recarregar: executar, setData }
}

/** Para ações pontuais (submit, excluir, depositar): controla estado "executando" e último erro. */
export function useAcao() {
  const [estado, setEstado] = useState({ executando: false, erro: null })

  const executar = useCallback(async (fn) => {
    setEstado({ executando: true, erro: null })
    try {
      const data = await fn()
      setEstado({ executando: false, erro: null })
      return { ok: true, data }
    } catch (erro) {
      setEstado({ executando: false, erro })
      return { ok: false, erro }
    }
  }, [])

  const limparErro = useCallback(() => setEstado((e) => (e.erro ? { ...e, erro: null } : e)), [])

  return { ...estado, executar, limparErro }
}
