import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Arrow } from '../components/System.jsx'
import { WHATSAPP } from '../lib/contact.js'
import { useAuth, inicioDe } from '../lib/auth.jsx'
import { Aviso, CampoSenha } from './ui.jsx'

export default function Entrar() {
  const { usuario, entrar } = useAuth()
  const navegar = useNavigate()
  const loc = useLocation()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { document.title = 'Entrar — Inorte' }, [])
  if (usuario) return <Navigate to={inicioDe(usuario)} replace />

  const enviar = async (e) => {
    e.preventDefault()
    setErro(''); setEnviando(true)
    try {
      const u = await entrar(email, senha)
      const destino = loc.state?.de && !u.trocarSenha ? loc.state.de : inicioDe(u)
      navegar(destino, { replace: true })
    } catch (err) {
      setErro(err.message); setEnviando(false)
    }
  }

  return (
    <div className="login">
      <section className="login-band band on-blue">
        <Link to="/" className="login-brand" aria-label="Inorte — voltar ao site">
          <Arrow size={30} />
          <span>
            <span className="brand-name">INORTE</span>
            <span className="brand-sub" style={{ display: 'block' }}>CONTABILIDADE E GESTÃO</span>
          </span>
        </Link>
        <div className="login-band-txt">
          <p className="eyebrow">Área do cliente</p>
          <h1 className="h2">Suas simulações e relatórios, num só lugar.</h1>
          <p className="lead">Acesso exclusivo para clientes da Inorte. O login é criado pela nossa equipe, já ligado às empresas que você acompanha.</p>
        </div>
        <Link to="/" className="link login-voltar">← Voltar ao site</Link>
      </section>

      <section className="login-form-wrap">
        <form className="login-form" onSubmit={enviar} noValidate>
          <h2 className="h3">Entrar</h2>
          <p className="body">Use o e-mail e a senha que a Inorte enviou para você.</p>
          <label htmlFor="email">
            E-mail
            <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </label>
          <CampoSenha id="senha" rotulo="Senha" valor={senha} onChange={setSenha} autoComplete="current-password" />
          <Aviso>{erro}</Aviso>
          <button type="submit" className="btn lg btn-azul" disabled={enviando || !email || !senha}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="login-ajuda">
            Ainda não tem acesso ou esqueceu a senha? <a href={WHATSAPP} target="_blank" rel="noreferrer" className="link">Fale com a Inorte</a>. Por segurança, novos acessos e senhas são liberados só pela nossa equipe.
          </p>
        </form>
      </section>
    </div>
  )
}
