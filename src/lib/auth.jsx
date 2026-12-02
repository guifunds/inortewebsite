import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import * as api from './api.js'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = carregando
  useEffect(() => { api.sessaoAtual().then(setUsuario).catch(() => setUsuario(null)) }, [])
  // Sessão expirada no meio do uso: o servidor responde 401 e voltamos ao login.
  useEffect(() => {
    const expirou = () => setUsuario(null)
    window.addEventListener(api.EVENTO_SESSAO_EXPIRADA, expirou)
    return () => window.removeEventListener(api.EVENTO_SESSAO_EXPIRADA, expirou)
  }, [])

  const entrar = useCallback(async (email, senha) => { const u = await api.entrar(email, senha); setUsuario(u); return u }, [])
  const sair = useCallback(async () => { await api.sair(); setUsuario(null) }, [])
  const trocarSenha = useCallback(async (atual, nova) => { const u = await api.trocarSenha(atual, nova); setUsuario(u); return u }, [])

  return <Ctx.Provider value={{ usuario, entrar, sair, trocarSenha }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** Destino padrão depois do login, conforme o perfil. */
export const inicioDe = (u) => (u?.trocarSenha ? '/app/senha' : u?.papel === 'admin' ? '/admin' : '/app')

/**
 * Protege uma rota. Sem sessão: vai para /entrar. Com senha provisória:
 * só a tela de troca de senha fica liberada. `papel` restringe ao perfil.
 */
export function Protegida({ papel, children }) {
  const { usuario } = useAuth()
  const loc = useLocation()
  if (usuario === undefined) return <div className="app-loading" aria-busy="true">Carregando…</div>
  if (!usuario) return <Navigate to="/entrar" replace state={{ de: loc.pathname }} />
  if (usuario.trocarSenha && loc.pathname !== '/app/senha') return <Navigate to="/app/senha" replace />
  if (papel && usuario.papel !== papel) return <Navigate to={inicioDe(usuario)} replace />
  return children
}
