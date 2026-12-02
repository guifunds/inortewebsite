import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Arrow } from '../components/System.jsx'
import { relatorioPublico } from '../lib/api.js'
import RelatorioDoc from './RelatorioDoc.jsx'
import { Aviso, useCarregar } from './ui.jsx'

/** Relatório aberto por link compartilhado: sem login, só se aprovado e ativo. */
export default function Publico() {
  const { token } = useParams()
  const { dados: p, erro, carregando } = useCarregar(() => relatorioPublico(token), [token])

  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])
  useEffect(() => { if (p) document.title = `Relatório ${p.codigo} — Inorte` }, [p])

  return (
    <div className="app pub">
      <header className="app-bar">
        <div className="app-bar-in">
          <Link to="/" className="app-brand"><Arrow size={24} color="#0a5bd6" /><span className="brand-name">INORTE</span><span className="app-area">Relatório compartilhado</span></Link>
          {p && <button type="button" className="btn sm btn-azul" onClick={() => window.print()}>Baixar PDF</button>}
        </div>
      </header>
      <main className="app-main">
        <div className="wrap pub-wrap">
          {carregando && <p className="body">Carregando relatório…</p>}
          {erro && (
            <div className="card app-vazio">
              <p className="h4">Relatório indisponível</p>
              <Aviso>{erro}</Aviso>
              <p className="body">Se você precisa deste documento, peça um novo link a quem enviou.</p>
            </div>
          )}
          {p && <RelatorioDoc p={p} />}
        </div>
      </main>
    </div>
  )
}
