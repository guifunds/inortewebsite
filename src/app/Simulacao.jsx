import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import SimuladorCore from '../components/SimuladorCore.jsx'
import { minhasEmpresas, solicitarRelatorio } from '../lib/api.js'
import { brl, pct, sgn, indicadores } from '../lib/cbs.js'
import AppShell from './AppShell.jsx'
import { Aviso, Modal, useCarregar } from './ui.jsx'

/** Confirma o pedido mostrando exatamente o que será enviado para análise. */
function PedirRelatorio({ sim, onFechar }) {
  const navegar = useNavigate()
  const [destinatario, setDestinatario] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const ind = indicadores(sim)

  const enviar = async (e) => {
    e.preventDefault(); setErro(''); setEnviando(true)
    try {
      const p = await solicitarRelatorio({ ...sim, destinatario, mensagem })
      navegar(`/app/relatorios/${p.id}`, { state: { novo: true } })
    } catch (err) { setErro(err.message); setEnviando(false) }
  }

  return (
    <form className="app-form" onSubmit={enviar}>
      <p className="body">A Inorte confere a simulação antes de liberar o relatório para compartilhar. Você acompanha o andamento em <b>Meus relatórios</b>.</p>
      <dl className="app-resumo">
        <div><dt>Empresa</dt><dd>{sim.empresa.nome}</dd></div>
        <div><dt>Valor da nota</dt><dd>{brl(sim.P)}</dd></div>
        <div><dt>Alíquota de referência</dt><dd>{pct(sim.t, 2)}</dd></div>
        <div><dt>Reajuste negociado</dt><dd>{pct(sim.neg)}</dd></div>
        <div><dt>Perda com preço mantido</dt><dd>{pct(ind.perda)}</dd></div>
        <div><dt>Reajuste necessário</dt><dd>{sgn(ind.reajuste)}</dd></div>
      </dl>
      {sim.alterada && <Aviso tipo="info">Você alterou parâmetros da empresa nesta simulação. A Inorte vai revisar esses valores na análise.</Aviso>}
      <label htmlFor="dest">
        <span>Para quem é o relatório? <span className="app-opc">(opcional)</span></span>
        <input id="dest" value={destinatario} onChange={(e) => setDestinatario(e.target.value)} placeholder="Ex.: Diretoria de compras da Braskem" maxLength={120} />
      </label>
      <label htmlFor="msg">
        <span>Mensagem para a Inorte <span className="app-opc">(opcional)</span></span>
        <textarea id="msg" value={mensagem} onChange={(e) => setMensagem(e.target.value)} rows={3} maxLength={800} placeholder="Contexto da negociação, prazo, o que precisa constar." />
      </label>
      <Aviso>{erro}</Aviso>
      <div className="app-form-acoes">
        <button type="button" className="btn btn-ghost" onClick={onFechar}>Voltar</button>
        <button type="submit" className="btn btn-azul" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar para análise'}</button>
      </div>
    </form>
  )
}

export default function Simulacao() {
  const { dados: empresas, erro, carregando } = useCarregar(minhasEmpresas)
  const [pedido, setPedido] = useState(null)

  return (
    <AppShell
      titulo="Simulador CBS/IBS 2027"
      descricao="Teste preços e reajustes à vontade. Quando a simulação estiver pronta para mostrar a alguém, peça o relatório: a Inorte analisa e libera."
      acoes={<Link to="/app/relatorios" className="btn btn-ghost">Meus relatórios</Link>}
      largura="larga"
    >
      {carregando && <div className="wrap"><p className="body">Carregando empresas…</p></div>}
      {erro && <div className="wrap"><Aviso>{erro}</Aviso></div>}
      {empresas && empresas.length === 0 && (
        <div className="wrap"><div className="card app-vazio">Nenhuma empresa vinculada ao seu acesso ainda. Fale com a Inorte.</div></div>
      )}
      {empresas?.length > 0 && (
        <div className="sim">
          <SimuladorCore
            empresas={empresas}
            grupo={empresas[0].grupo}
            acao={(sim) => (
              <>
                <button type="button" className="btn btn-azul" onClick={() => setPedido(sim)}>
                  Solicitar relatório desta simulação <span className="arr">→</span>
                </button>
                <span className="sim-acao-nota">O relatório só pode ser compartilhado depois da análise da Inorte.</span>
              </>
            )}
          />
        </div>
      )}
      <Modal titulo="Solicitar relatório" aberto={!!pedido} onFechar={() => setPedido(null)}>
        {pedido && <PedirRelatorio sim={pedido} onFechar={() => setPedido(null)} />}
      </Modal>
    </AppShell>
  )
}
