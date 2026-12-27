import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import LoginPage from './components/LoginPage'
import Layout from './components/Layout'
import VisaoGeral from './components/VisaoGeral'
import Transacoes from './components/Transacoes'
import Categorias from './components/Categorias'
import Orcamentos from './components/Orcamentos'
import Metas from './components/Metas'
import { mesAtual } from './utils/format'

const ABAS = [
  { id: 'visao', rotulo: 'Visão geral' },
  { id: 'transacoes', rotulo: 'Transações' },
  { id: 'orcamentos', rotulo: 'Orçamentos' },
  { id: 'metas', rotulo: 'Metas' },
  { id: 'categorias', rotulo: 'Categorias' },
]
const IDS = ABAS.map((a) => a.id)

function abaDoHash() {
  const h = window.location.hash.replace('#', '')
  return IDS.includes(h) ? h : 'visao'
}

function Painel() {
  const { usuario, verificando } = useAuth()
  const [aba, setAba] = useState(abaDoHash)
  const [mes, setMes] = useState(mesAtual)

  useEffect(() => {
    const aoMudarHash = () => setAba(abaDoHash())
    window.addEventListener('hashchange', aoMudarHash)
    return () => window.removeEventListener('hashchange', aoMudarHash)
  }, [])

  if (verificando) {
    return (
      <div className="tela-carregando" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <p>Verificando sua sessão…</p>
      </div>
    )
  }

  if (!usuario) return <LoginPage />

  return (
    <Layout abas={ABAS} aba={aba} aoMudarAba={setAba}>
      {aba === 'visao' && <VisaoGeral mes={mes} setMes={setMes} irPara={setAba} />}
      {aba === 'transacoes' && <Transacoes mesInicial={mes} />}
      {aba === 'orcamentos' && <Orcamentos mes={mes} setMes={setMes} />}
      {aba === 'metas' && <Metas />}
      {aba === 'categorias' && <Categorias />}
    </Layout>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Painel />
      </AuthProvider>
    </ToastProvider>
  )
}
