import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminPedidos } from '../lib/api.js'
import { brl, pct, sgn } from '../lib/cbs.js'
import AppShell from './AppShell.jsx'
import { Aviso, Status, dataBR, useCarregar } from './ui.jsx'

const FILTROS = [
  ['pendente', 'Em análise'],
  ['aprovado', 'Aprovados'],
  ['recusado', 'Recusados'],
  ['todos', 'Todos'],
]

export default function AdminPedidos() {
  const { dados, erro } = useCarregar(adminPedidos)
  const [filtro, setFiltro] = useState('pendente')
  const conta = (s) => (dados || []).filter((p) => s === 'todos' || p.status === s).length
  const lista = (dados || []).filter((p) => filtro === 'todos' || p.status === filtro)
  // na fila de análise, o mais antigo primeiro
  if (filtro === 'pendente') lista.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))

  return (
    <AppShell titulo="Pedidos de relatório" descricao="Confira cada simulação antes de liberar. Ao aprovar, o cliente pode baixar o PDF e compartilhar o link.">
      <div className="wrap">
        <Aviso>{erro}</Aviso>
        <div className="app-tabs" role="tablist" aria-label="Filtrar pedidos">
          {FILTROS.map(([s, l]) => (
            <button key={s} type="button" role="tab" aria-selected={filtro === s} className={filtro === s ? 'on' : ''} onClick={() => setFiltro(s)}>
              {l}<span>{conta(s)}</span>
            </button>
          ))}
        </div>
        {dados && lista.length === 0 && (
          <div className="card app-vazio">{filtro === 'pendente' ? 'Nenhum pedido aguardando análise.' : 'Nada por aqui.'}</div>
        )}
        {lista.length > 0 && (
          <div className="card app-lista">
            <table className="app-table">
              <thead><tr><th>Relatório</th><th>Cliente</th><th>Empresa</th><th>Nota</th><th>Reajuste</th><th>Enviado em</th><th>Situação</th></tr></thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/admin/pedidos/${p.id}`} className="link">{p.codigo}</Link>
                      {p.parametrosAlterados && <small className="app-alerta">Parâmetros alterados</small>}
                    </td>
                    <td>{p.usuarioNome}{p.destinatario && <small>Para: {p.destinatario}</small>}</td>
                    <td>{p.simulacao.empresa.nome}</td>
                    <td className="num">{brl(p.simulacao.P)}</td>
                    <td className="num">{sgn(p.resumo.reajuste)} <small>perda {pct(p.resumo.perda)}</small></td>
                    <td>{dataBR(p.criadoEm)}</td>
                    <td><Status s={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  )
}
