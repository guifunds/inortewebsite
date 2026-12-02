import { useState } from 'react'
import * as api from '../lib/api.js'
import AppShell from './AppShell.jsx'
import { Aviso, BotaoCopiar, Modal, dataBR, useCarregar } from './ui.jsx'

function EscolherEmpresas({ empresas, valor, onChange }) {
  const alternar = (id) => onChange(valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id])
  const grupos = [...new Set(empresas.map((e) => e.grupo))]
  return (
    <fieldset className="app-check">
      <legend>Empresas que este acesso pode simular</legend>
      {grupos.map((g) => {
        const doGrupo = empresas.filter((e) => e.grupo === g)
        const todas = doGrupo.every((e) => valor.includes(e.id))
        return (
          <div key={g} className="app-check-grupo">
            <div className="app-check-t">
              <span>{g}</span>
              <button type="button" className="link" onClick={() => onChange(todas ? valor.filter((id) => !doGrupo.some((e) => e.id === id)) : [...new Set([...valor, ...doGrupo.map((e) => e.id)])])}>
                {todas ? 'Desmarcar todas' : 'Marcar todas'}
              </button>
            </div>
            {doGrupo.map((e) => (
              <label key={e.id} className="app-check-item">
                <input type="checkbox" aria-label={e.nome} checked={valor.includes(e.id)} onChange={() => alternar(e.id)} />
                <span>{e.nome}</span><small>{e.reg === 'LP' ? 'Lucro Presumido' : `Simples · ${e.anexo}`}</small>
              </label>
            ))}
          </div>
        )
      })}
    </fieldset>
  )
}

/** Mostra a senha provisória uma única vez, com texto pronto para enviar ao cliente. */
function Credenciais({ dados, onFechar }) {
  const { usuario, senhaProvisoria } = dados
  const msg = `Olá, ${usuario.nome.split(' ')[0]}! Seu acesso à área do cliente da Inorte está pronto.\n\nEndereço: ${window.location.origin}/entrar\nE-mail: ${usuario.email}\nSenha provisória: ${senhaProvisoria}\n\nNo primeiro acesso o sistema pede para você criar uma senha própria.`
  return (
    <div className="app-form">
      <Aviso tipo="info">Esta senha aparece só agora. Envie ao cliente por um canal seguro (de preferência separado do e-mail de acesso). No primeiro login ele cria a própria senha.</Aviso>
      <dl className="app-resumo">
        <div><dt>E-mail</dt><dd>{usuario.email}</dd></div>
        <div><dt>Senha provisória</dt><dd className="app-mono">{senhaProvisoria}</dd></div>
      </dl>
      <div className="app-form-acoes">
        <BotaoCopiar texto={msg} rotulo="Copiar mensagem para o cliente" className="btn btn-azul" />
        <button type="button" className="btn btn-ghost" onClick={onFechar}>Concluir</button>
      </div>
    </div>
  )
}

function NovoCliente({ empresas, onCriado }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [sel, setSel] = useState([])
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault(); setErro(''); setEnviando(true)
    try { onCriado(await api.criarUsuario({ nome, email, empresas: sel })) } catch (err) { setErro(err.message); setEnviando(false) }
  }
  return (
    <form className="app-form" onSubmit={enviar}>
      <div className="form-row">
        <label htmlFor="nc-nome">Nome do responsável<input id="nc-nome" value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus /></label>
        <label htmlFor="nc-email">E-mail de acesso<input id="nc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      </div>
      <EscolherEmpresas empresas={empresas} valor={sel} onChange={setSel} />
      <Aviso>{erro}</Aviso>
      <div className="app-form-acoes">
        <button type="submit" className="btn btn-azul" disabled={enviando}>{enviando ? 'Criando…' : 'Criar acesso e gerar senha'}</button>
      </div>
    </form>
  )
}

function EditarEmpresas({ usuario, empresas, onSalvo }) {
  const [sel, setSel] = useState(usuario.empresas)
  const [erro, setErro] = useState('')
  const salvar = async () => {
    setErro('')
    try { await api.alterarUsuario(usuario.id, { empresas: sel }); onSalvo() } catch (e) { setErro(e.message) }
  }
  return (
    <div className="app-form">
      <EscolherEmpresas empresas={empresas} valor={sel} onChange={setSel} />
      <Aviso>{erro}</Aviso>
      <div className="app-form-acoes"><button type="button" className="btn btn-azul" onClick={salvar}>Salvar empresas</button></div>
    </div>
  )
}

export default function AdminClientes() {
  const usuarios = useCarregar(api.adminUsuarios)
  const empresas = useCarregar(api.adminEmpresas)
  const [modal, setModal] = useState(null) // { tipo: 'novo' | 'cred' | 'empresas', dados }
  const [erro, setErro] = useState('')
  const fechar = () => setModal(null)
  const nomeEmpresa = (id) => empresas.dados?.find((e) => e.id === id)?.nome || id
  const clientes = (usuarios.dados || []).filter((u) => u.papel === 'cliente')

  const redefinir = async (u) => {
    if (!window.confirm(`Gerar nova senha provisória para ${u.nome}? A senha atual deixa de funcionar.`)) return
    setErro('')
    try { setModal({ tipo: 'cred', dados: await api.redefinirSenha(u.id) }); usuarios.recarregar() } catch (e) { setErro(e.message) }
  }
  const alternarAtivo = async (u) => {
    if (u.ativo && !window.confirm(`Desativar o acesso de ${u.nome}? Ele não vai conseguir entrar até ser reativado.`)) return
    setErro('')
    try { await api.alterarUsuario(u.id, { ativo: !u.ativo }); usuarios.recarregar() } catch (e) { setErro(e.message) }
  }

  return (
    <AppShell
      titulo="Clientes"
      descricao="Só a Inorte cria acessos. Cada login já nasce ligado às empresas do cliente, com senha provisória trocada no primeiro acesso."
      acoes={<button type="button" className="btn btn-azul" onClick={() => setModal({ tipo: 'novo' })} disabled={!empresas.dados}>Novo acesso</button>}
    >
      <div className="wrap">
        <Aviso>{usuarios.erro || erro}</Aviso>
        {usuarios.dados && clientes.length === 0 && <div className="card app-vazio">Nenhum cliente cadastrado ainda.</div>}
        {clientes.length > 0 && (
          <div className="card app-lista">
            <table className="app-table">
              <thead><tr><th>Cliente</th><th>Empresas</th><th>Último acesso</th><th>Situação</th><th><span className="sr">Ações</span></th></tr></thead>
              <tbody>
                {clientes.map((u) => (
                  <tr key={u.id} className={u.ativo ? '' : 'off'}>
                    <td>{u.nome}<small>{u.email}</small></td>
                    <td className="app-emp">{u.empresas.map(nomeEmpresa).join(', ')}</td>
                    <td>{u.ultimoAcesso ? dataBR(u.ultimoAcesso) : 'Nunca entrou'}</td>
                    <td>{!u.ativo ? <span className="st st-off">Desativado</span> : u.trocarSenha ? <span className="st st-pend">Senha provisória</span> : <span className="st st-ok">Ativo</span>}</td>
                    <td className="app-row-acoes">
                      <button type="button" className="link" onClick={() => setModal({ tipo: 'empresas', dados: u })}>Empresas</button>
                      <button type="button" className="link" onClick={() => redefinir(u)}>Nova senha</button>
                      <button type="button" className="link" onClick={() => alternarAtivo(u)}>{u.ativo ? 'Desativar' : 'Reativar'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="app-rodape-nota">Administradores são cadastrados direto no banco de dados pela Inorte e não aparecem nesta lista.</p>
      </div>

      <Modal titulo="Novo acesso de cliente" aberto={modal?.tipo === 'novo'} onFechar={fechar}>
        {empresas.dados && <NovoCliente empresas={empresas.dados} onCriado={(d) => { usuarios.recarregar(); setModal({ tipo: 'cred', dados: d }) }} />}
      </Modal>
      <Modal titulo="Acesso pronto" aberto={modal?.tipo === 'cred'} onFechar={fechar}>
        {modal?.tipo === 'cred' && <Credenciais dados={modal.dados} onFechar={fechar} />}
      </Modal>
      <Modal titulo={`Empresas de ${modal?.dados?.nome || ''}`} aberto={modal?.tipo === 'empresas'} onFechar={fechar}>
        {modal?.tipo === 'empresas' && empresas.dados && <EditarEmpresas usuario={modal.dados} empresas={empresas.dados} onSalvo={() => { usuarios.recarregar(); fechar() }} />}
      </Modal>
    </AppShell>
  )
}
