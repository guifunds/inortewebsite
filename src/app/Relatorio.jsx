import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import * as api from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import AppShell from './AppShell.jsx'
import RelatorioDoc from './RelatorioDoc.jsx'
import { Aviso, BotaoCopiar, Status, dataBR, useCarregar } from './ui.jsx'

const linkPublico = (tk) => `${window.location.origin}/r/${tk}`

/** Decisão do administrador sobre um pedido em análise. */
function Decisao({ p, onFeito }) {
  const [modo, setModo] = useState(null) // 'aprovar' | 'recusar'
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const confirmar = async () => {
    setErro(''); setEnviando(true)
    try {
      const novo = modo === 'aprovar' ? await api.aprovarPedido(p.id, texto) : await api.recusarPedido(p.id, texto)
      onFeito(novo)
      window.dispatchEvent(new Event('inorte:pedidos'))
    } catch (e) { setErro(e.message) }
    setEnviando(false)
  }

  if (!modo) {
    return (
      <div className="rel-acoes">
        <button type="button" className="btn btn-azul" onClick={() => setModo('aprovar')}>Aprovar relatório</button>
        <button type="button" className="btn btn-ghost" onClick={() => setModo('recusar')}>Recusar</button>
      </div>
    )
  }
  const aprovar = modo === 'aprovar'
  return (
    <div className="app-form">
      <label htmlFor="decisao">
        <span>{aprovar ? <>Observação para o relatório <span className="app-opc">(opcional, sai no documento)</span></> : 'Motivo da recusa (o cliente vê)'}</span>
        <textarea id="decisao" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1200} autoFocus
          placeholder={aprovar ? 'Ex.: valores conferidos com o Anexo I do parecer.' : 'Ex.: o reajuste negociado não considera a retenção de ISS. Ajuste e envie de novo.'} />
      </label>
      <Aviso>{erro}</Aviso>
      <div className="rel-acoes">
        <button type="button" className={`btn ${aprovar ? 'btn-azul' : 'btn-navy'}`} onClick={confirmar} disabled={enviando || (!aprovar && !texto.trim())}>
          {enviando ? 'Salvando…' : aprovar ? 'Confirmar aprovação' : 'Confirmar recusa'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => { setModo(null); setTexto(''); setErro('') }}>Voltar</button>
      </div>
    </div>
  )
}

export default function Relatorio() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const loc = useLocation()
  const admin = usuario.papel === 'admin'
  const { dados, erro, recarregar } = useCarregar(() => api.pedido(id), [id])
  const [p, setP] = useState(null)
  const [erroAcao, setErroAcao] = useState('')
  const atual = p && p.id === id ? p : dados

  const acao = async (fn) => {
    setErroAcao('')
    try { setP(await fn(atual.id)); recarregar() } catch (e) { setErroAcao(e.message) }
  }

  if (erro) return <AppShell titulo="Relatório"><div className="wrap"><Aviso>{erro}</Aviso></div></AppShell>
  if (!atual) return <AppShell titulo="Relatório"><div className="wrap"><p className="body">Carregando…</p></div></AppShell>

  const aprovado = atual.status === 'aprovado'
  const voltar = admin ? '/admin' : '/app/relatorios'

  return (
    <AppShell
      titulo={`Relatório ${atual.codigo}`}
      descricao={`${atual.simulacao.empresa.nome} · solicitado por ${atual.usuarioNome} em ${dataBR(atual.criadoEm)}`}
      acoes={<Link to={voltar} className="btn btn-ghost">← {admin ? 'Pedidos' : 'Meus relatórios'}</Link>}
      largura="larga"
    >
      <div className="wrap rel-grid">
        <div className="rel-doc"><RelatorioDoc p={atual} /></div>

        <aside className="rel-side">
          {loc.state?.novo && atual.status === 'pendente' && (
            <Aviso tipo="ok">Pedido enviado. A Inorte vai analisar e você acompanha a situação aqui.</Aviso>
          )}
          <section className="card rel-card">
            <div className="rel-status"><span>Situação</span><Status s={atual.status} /></div>
            <ol className="rel-linha">
              <li className="on">Enviado para análise<small>{dataBR(atual.criadoEm)}</small></li>
              {atual.status === 'pendente' && <li>Em análise pela Inorte</li>}
              {atual.decididoEm && <li className="on">{{ aprovado: 'Aprovado', revogado: 'Aprovado', recusado: 'Recusado', cancelado: 'Cancelado pelo cliente' }[atual.status]}<small>{dataBR(atual.decididoEm)}{atual.decididoPor ? ` · ${atual.decididoPor}` : ''}</small></li>}
              {atual.revogadoEm && <li className="on">Link desativado<small>{dataBR(atual.revogadoEm)} · {atual.revogadoPor}</small></li>}
            </ol>

            {atual.status === 'recusado' && (
              <div className="rel-motivo"><b>Motivo informado pela Inorte</b><p>{atual.motivo}</p></div>
            )}

            {aprovado && !atual.token && (
              <div className="rel-share">
                <b>Link expirado</b>
                <p>O prazo do link terminou. Baixe o PDF ou peça um novo relatório.</p>
                <div className="rel-acoes"><button type="button" className="btn sm btn-ghost" onClick={() => window.print()}>Baixar PDF</button></div>
              </div>
            )}
            {aprovado && atual.token && (
              <div className="rel-share">
                <b>Link para compartilhar</b>
                <p>Quem tiver o link vê o relatório, sem precisar de login{atual.linkExpiraEm ? `. Válido até ${dataBR(atual.linkExpiraEm, false)}` : ''}.</p>
                <code>{linkPublico(atual.token)}</code>
                <div className="rel-acoes">
                  <BotaoCopiar texto={linkPublico(atual.token)} rotulo="Copiar link" className="btn sm btn-azul" />
                  <button type="button" className="btn sm btn-ghost" onClick={() => window.print()}>Baixar PDF</button>
                </div>
              </div>
            )}

            {!admin && atual.status === 'pendente' && (
              <button type="button" className="btn sm btn-ghost" onClick={() => acao(api.cancelarPedido)}>Cancelar pedido</button>
            )}
            {!admin && atual.status === 'recusado' && <Link to="/app" className="btn sm btn-azul">Fazer nova simulação</Link>}

            {admin && atual.status === 'pendente' && <Decisao p={atual} onFeito={(novo) => { setP(novo); recarregar() }} />}
            {admin && aprovado && (
              <button type="button" className="btn sm btn-ghost rel-revogar" onClick={() => { if (window.confirm('Desativar o link? Quem já recebeu não vai conseguir abrir mais.')) acao(api.revogarLink) }}>
                Desativar link
              </button>
            )}
            <Aviso>{erroAcao}</Aviso>
          </section>

          {(atual.destinatario || atual.mensagem || atual.parametrosAlterados) && (
            <section className="card rel-card">
              <b className="rel-k">Do cliente</b>
              {atual.destinatario && <p><span>Para:</span> {atual.destinatario}</p>}
              {atual.mensagem && <p className="rel-msg">{atual.mensagem}</p>}
              {atual.parametrosAlterados && <Aviso tipo="info">Os parâmetros da empresa foram alterados nesta simulação. Confira a seção “Premissas”.</Aviso>}
            </section>
          )}
        </aside>
      </div>
    </AppShell>
  )
}
