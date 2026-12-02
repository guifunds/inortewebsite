import { Link } from 'react-router-dom'
import { meusPedidos } from '../lib/api.js'
import { brl, pct, sgn } from '../lib/cbs.js'
import AppShell from './AppShell.jsx'
import { Aviso, Status, dataBR, useCarregar } from './ui.jsx'

export default function Relatorios() {
  const { dados, erro, carregando } = useCarregar(meusPedidos)

  return (
    <AppShell
      titulo="Meus relatórios"
      descricao="Cada pedido guarda a simulação como estava no momento do envio. Relatórios aprovados podem ser baixados em PDF e compartilhados por link."
      acoes={<Link to="/app" className="btn btn-azul">Nova simulação</Link>}
    >
      <div className="wrap">
        <Aviso>{erro}</Aviso>
        {carregando && !dados && <p className="body">Carregando…</p>}
        {dados?.length === 0 && (
          <div className="card app-vazio">
            <p className="h4">Nenhum relatório solicitado ainda.</p>
            <p className="body">No simulador, ajuste os valores e clique em “Solicitar relatório desta simulação”.</p>
          </div>
        )}
        {dados?.length > 0 && (
          <div className="card app-lista">
            <table className="app-table">
              <thead><tr><th>Relatório</th><th>Empresa</th><th>Nota</th><th>Reajuste necessário</th><th>Enviado em</th><th>Situação</th></tr></thead>
              <tbody>
                {dados.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/app/relatorios/${p.id}`} className="link">{p.codigo}</Link>{p.destinatario && <small>{p.destinatario}</small>}</td>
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
