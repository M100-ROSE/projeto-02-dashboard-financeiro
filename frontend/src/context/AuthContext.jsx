import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, clearSession, emModoDemo, getToken, getUsuarioSalvo, onModoDemo, setSession } from '../api'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (getToken() ? getUsuarioSalvo() : null))
  const [verificando, setVerificando] = useState(() => Boolean(getToken()))
  const [modoDemo, setModoDemo] = useState(() => emModoDemo())

  useEffect(() => onModoDemo(setModoDemo), [])

  // Revalida o token salvo ao abrir o app
  useEffect(() => {
    if (!getToken()) return undefined
    let ativo = true
    api.auth
      .me()
      .then((u) => {
        if (!ativo) return
        if (u) {
          setUsuario(u)
          setSession(null, u)
        }
      })
      .catch(() => {
        if (!ativo) return
        clearSession()
        setUsuario(null)
      })
      .finally(() => {
        if (ativo) setVerificando(false)
      })
    return () => {
      ativo = false
    }
  }, [])

  const aplicarSessao = useCallback(({ token, usuario: u }) => {
    const dados = u || getUsuarioSalvo()
    if (token) setSession(token, dados)
    setUsuario(dados)
    return dados
  }, [])

  const login = useCallback(async (credenciais) => aplicarSessao(await api.auth.login(credenciais)), [aplicarSessao])
  const registrar = useCallback(async (dados) => aplicarSessao(await api.auth.registrar(dados)), [aplicarSessao])

  const sair = useCallback(() => {
    clearSession()
    setUsuario(null)
  }, [])

  const valor = useMemo(
    () => ({ usuario, verificando, modoDemo, login, registrar, sair }),
    [usuario, verificando, modoDemo, login, registrar, sair],
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
