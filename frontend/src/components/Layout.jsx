import { useAuth } from '../context/AuthContext'
import { API_URL } from '../api'

function iniciais(nome = '') {
  const partes = String(nome).trim().split(/\s+/).filter(Boolean)
  if (!partes.length) return '?'
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

export default function Layout({ abas, aba, aoMudarAba, children }) {
  const { usuario, sair, modoDemo } = useAuth()

  function aoClicarAba(e, id) {
    aoMudarAba(id)
    // mantém o hash sincronizado sem "pular" a página
    if (window.location.hash !== `#${id}`) window.history.replaceState(null, '', `#${id}`)
    e.currentTarget.focus()
  }

  return (
    <div className="app">
      <a className="pular-para-conteudo" href="#conteudo">
        Pular para o conteúdo
      </a>

      <header className="cabecalho">
        <div className="cabecalho__interno">
          <div className="marca">
            <span className="marca__icone" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="26" height="26" focusable="false">
                <rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor" opacity=".18" />
                <path d="M8 20l5-6 4 3.5L24 10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="24" cy="10" r="2.4" fill="currentColor" />
              </svg>
            </span>
            <span className="marca__texto">Finanças Pessoais</span>
          </div>

          <div className="cabecalho__usuario">
            <span className="usuario" title={usuario?.email || ''}>
              <span className="usuario__avatar" aria-hidden="true">
                {iniciais(usuario?.nome)}
              </span>
              <span className="usuario__nome">{usuario?.nome || 'Usuário'}</span>
            </span>
            <button type="button" className="botao botao--secundario botao--pequeno" onClick={sair}>
              Sair
            </button>
          </div>
        </div>

        <nav className="abas" aria-label="Seções do painel">
          <ul className="abas__lista">
            {abas.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className={`abas__botao ${aba === a.id ? 'abas__botao--ativa' : ''}`}
                  aria-current={aba === a.id ? 'page' : undefined}
                  onClick={(e) => aoClicarAba(e, a.id)}
                >
                  {a.rotulo}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {modoDemo && (
        <div className="banner-demo" role="status">
          <div className="banner-demo__interno">
            <strong>Modo demonstração.</strong>
            <span>
              A API em <code>{API_URL}</code> não respondeu — os dados exibidos são fictícios e ficam salvos apenas neste navegador.
            </span>
            <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => window.location.reload()}>
              Tentar reconectar
            </button>
          </div>
        </div>
      )}

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        {children}
      </main>

      <footer className="rodape">
        <p>
          Finanças Pessoais · painel conectado a <code>{API_URL}</code>
        </p>
      </footer>
    </div>
  )
}
