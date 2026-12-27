export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

const TOKEN_KEY = 'df_token'
const USER_KEY = 'df_usuario'

export class ApiError extends Error {
  constructor(message, { status = 0, network = false, body = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.network = network
    this.body = body
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function getUsuarioSalvo() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

export function setSession(token, usuario) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    if (usuario) localStorage.setItem(USER_KEY, JSON.stringify(usuario))
  } catch {
    /* storage indisponível (modo privado) — sessão só em memória */
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch {
    /* noop */
  }
}

/**
 * Requisição JSON com timeout. Lança ApiError:
 *  - network=true quando não houve resposta (offline, timeout, CORS, servidor fora)
 *  - status=HTTP quando o servidor respondeu com erro
 */
export async function http(path, { method = 'GET', body, auth = true, timeout = 8000 } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
  } catch {
    throw new ApiError('Não foi possível conectar à API.', { network: true })
  } finally {
    clearTimeout(timer)
  }

  const texto = await res.text().catch(() => '')
  let data = null
  if (texto) {
    try {
      data = JSON.parse(texto)
    } catch {
      data = texto
    }
  }

  if (!res.ok) {
    const bruto = data && typeof data === 'object' ? data.erro || data.error || data.message || data.mensagem || data.detalhe || data.detail : null
    let msg = typeof bruto === 'string' ? bruto : ''
    if (Array.isArray(bruto)) {
      msg = bruto.map((e) => e?.mensagem || e?.message || String(e)).join(' ')
    } else if (bruto && typeof bruto === 'object') {
      msg = bruto.mensagem || bruto.message || ''
    }
    if (!msg) msg = `Erro ${res.status} ao comunicar com o servidor.`
    throw new ApiError(msg, { status: res.status, body: data })
  }

  return data
}
