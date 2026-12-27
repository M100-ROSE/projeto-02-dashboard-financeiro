import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { CREDENCIAIS_DEMO } from '../api'
import { AvisoErro } from './Estado'

export default function LoginPage() {
  const { login, registrar, modoDemo } = useAuth()
  const [modo, setModo] = useState('login')
  const [form, setForm] = useState({ nome: '', email: '', senha: '' })
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(null)

  const alterar = (campo) => (e) => {
    setForm((f) => ({ ...f, [campo]: e.target.value }))
    if (erro) setErro(null)
  }

  function alternarModo() {
    setModo((m) => (m === 'login' ? 'registro' : 'login'))
    setErro(null)
  }

  async function enviar(e) {
    e.preventDefault()
    if (enviando) return
    if (modo === 'registro' && !form.nome.trim()) return setErro(new Error('Informe seu nome.'))
    if (!form.email.trim() || !form.senha) return setErro(new Error('Informe e-mail e senha.'))
    if (modo === 'registro' && form.senha.length < 6) return setErro(new Error('A senha deve ter pelo menos 6 caracteres.'))
    setEnviando(true)
    setErro(null)
    try {
      if (modo === 'login') await login({ email: form.email.trim(), senha: form.senha })
      else await registrar({ nome: form.nome.trim(), email: form.email.trim(), senha: form.senha })
    } catch (err) {
      setErro(err)
    } finally {
      setEnviando(false)
    }
  }

  async function entrarDemo() {
    if (enviando) return
    setErro(null)
    setEnviando(true)
    try {
      try {
        await login(CREDENCIAIS_DEMO)
      } catch {
        await registrar({ nome: 'Usuário Demo', ...CREDENCIAIS_DEMO })
      }
    } catch (err) {
      setErro(err)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="login">
      <section className="login__marca">
        <div className="login__logo" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="32" height="32" focusable="false">
            <rect x="2" y="2" width="28" height="28" rx="9" fill="rgba(255,255,255,.14)" />
            <path d="M8 20l5-6 4 3.5L24 10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="10" r="2.4" fill="#a7f3d0" />
          </svg>
          <span>Finanças Pessoais</span>
        </div>
        <h2 className="login__chamada">Clareza total sobre o seu dinheiro, mês a mês.</h2>
        <ul className="login__beneficios">
          <li>Receitas, despesas e saldo do mês em um só lugar</li>
          <li>Evolução dos últimos 6 meses e gastos por categoria</li>
          <li>Orçamentos com alerta de limite e metas com depósitos</li>
        </ul>
      </section>

      <section className="login__painel" aria-labelledby="titulo-login">
        <div className="login__cartao">
          <h1 id="titulo-login" className="login__titulo">
            {modo === 'login' ? 'Entrar na sua conta' : 'Criar sua conta'}
          </h1>
          <p className="login__subtitulo">
            {modo === 'login' ? 'Acesse o painel para acompanhar suas finanças.' : 'Leva menos de um minuto. Seus dados ficam só com você.'}
          </p>

          {modoDemo && (
            <p className="aviso aviso--info" role="status">
              API indisponível no momento. Você está no <strong>modo demonstração</strong>, com dados salvos apenas neste navegador.
            </p>
          )}

          <form className="form" onSubmit={enviar} noValidate>
            {modo === 'registro' && (
              <div className="campo">
                <label htmlFor="login-nome">Nome</label>
                <input
                  id="login-nome"
                  name="nome"
                  type="text"
                  autoComplete="name"
                  placeholder="Como podemos te chamar?"
                  value={form.nome}
                  onChange={alterar('nome')}
                  required
                />
              </div>
            )}
            <div className="campo">
              <label htmlFor="login-email">E-mail</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="voce@exemplo.com"
                value={form.email}
                onChange={alterar('email')}
                required
              />
            </div>
            <div className="campo">
              <label htmlFor="login-senha">Senha</label>
              <div className="campo__com-botao">
                <input
                  id="login-senha"
                  name="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
                  placeholder={modo === 'registro' ? 'Mínimo de 6 caracteres' : 'Sua senha'}
                  value={form.senha}
                  onChange={alterar('senha')}
                  minLength={6}
                  required
                  aria-describedby={modo === 'registro' ? 'login-senha-dica' : undefined}
                />
                <button
                  type="button"
                  className="botao botao--link"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-pressed={mostrarSenha}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              {modo === 'registro' && (
                <small id="login-senha-dica" className="campo__dica">
                  Use pelo menos 6 caracteres.
                </small>
              )}
            </div>

            <AvisoErro erro={erro} />

            <button type="submit" className="botao botao--primario botao--bloco" disabled={enviando}>
              {enviando ? 'Aguarde…' : modo === 'login' ? 'Entrar' : 'Criar conta e entrar'}
            </button>
          </form>

          <p className="login__troca">
            {modo === 'login' ? 'Ainda não tem conta?' : 'Já tem uma conta?'}{' '}
            <button type="button" className="botao botao--link" onClick={alternarModo}>
              {modo === 'login' ? 'Criar conta' : 'Entrar'}
            </button>
          </p>

          <div className="login__demo">
            <p>
              Quer só experimentar? Use a conta de demonstração <code>{CREDENCIAIS_DEMO.email}</code> / <code>{CREDENCIAIS_DEMO.senha}</code>.
            </p>
            <button type="button" className="botao botao--secundario botao--bloco" onClick={entrarDemo} disabled={enviando}>
              Entrar com a conta demo
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
