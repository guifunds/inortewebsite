import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Arrow } from '../components/System.jsx'
import { useAuth } from '../lib/auth.jsx'
import { adminPedidos } from '../lib/api.js'

const NAV = {
  cliente: [
    { to: '/app', label: 'Simulador', end: true },
    { to: '/app/relatorios', label: 'Meus relatórios' },
  ],
  admin: [
    { to: '/admin', label: 'Pedidos', end: true, contador: true },
    { to: '/admin/clientes', label: 'Clientes' },
    { to: '/app', label: 'Simulador', end: true },
  ],
}

/** Moldura da área logada: barra própria, sem o cabeçalho de marketing do site. */
export default function AppShell({ titulo, descricao, acoes, children, largura }) {
  const { usuario, sair } = useAuth()
  const navegar = useNavigate()
  const [pendentes, setPendentes] = useState(0)
  const [menu, setMenu] = useState(false)
  const admin = usuario?.papel === 'admin'

  useEffect(() => {
    if (!admin) return
    const contar = () => adminPedidos().then((ps) => setPendentes(ps.filter((p) => p.status === 'pendente').length)).catch(() => {})
    contar()
    window.addEventListener('inorte:pedidos', contar) // disparado após aprovar/recusar
    return () => window.removeEventListener('inorte:pedidos', contar)
  }, [admin, titulo])
  useEffect(() => { document.title = `${titulo} — Inorte` }, [titulo])

  const fazerSair = async () => { await sair(); navegar('/entrar', { replace: true }) }
  const links = usuario?.trocarSenha ? [] : NAV[usuario?.papel] || []

  return (
    <div className="app">
      <header className="app-bar">
        <div className="app-bar-in">
          <Link to={admin ? '/admin' : '/app'} className="app-brand" aria-label="Início da área Inorte">
            <Arrow size={24} color="#0a5bd6" />
            <span className="brand-name">INORTE</span>
            <span className="app-area">{admin ? 'Administração' : 'Área do cliente'}</span>
          </Link>
          <nav className={`app-nav${menu ? ' open' : ''}`} aria-label="Navegação da área">
            {links.map((l) => (
              <NavLink key={l.to + l.label} to={l.to} end={l.end} onClick={() => setMenu(false)}>
                {l.label}{l.contador && pendentes > 0 && <span className="app-count" aria-label={`${pendentes} em análise`}>{pendentes}</span>}
              </NavLink>
            ))}
            <div className="app-user">
              <NavLink to="/app/senha" onClick={() => setMenu(false)} title="Trocar senha">{usuario?.nome}</NavLink>
              <button type="button" onClick={fazerSair}>Sair</button>
            </div>
          </nav>
          <button type="button" className="app-menu" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu((v) => !v)}>
            {menu ? 'Fechar' : 'Menu'}
          </button>
        </div>
      </header>

      <main className={`app-main${largura === 'larga' ? ' larga' : ''}`}>
        <div className="app-head wrap">
          <div>
            <h1 className="h3">{titulo}</h1>
            {descricao && <p className="body">{descricao}</p>}
          </div>
          {acoes && <div className="app-head-acoes">{acoes}</div>}
        </div>
        {children}
      </main>

      <footer className="app-foot wrap">
        <span>Inorte Consultoria Contábil e Gestão Empresarial</span>
        <Link to="/">Voltar ao site</Link>
      </footer>
    </div>
  )
}
