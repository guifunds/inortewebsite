import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, inicioDe } from '../lib/auth.jsx'
import { REGRA_SENHA } from '../lib/api.js'
import AppShell from './AppShell.jsx'
import { Aviso, CampoSenha } from './ui.jsx'

export default function TrocarSenha() {
  const { usuario, trocarSenha } = useAuth()
  const navegar = useNavigate()
  const obrigatoria = usuario.trocarSenha
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [conf, setConf] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setErro(''); setOk('')
    if (nova !== conf) { setErro('A confirmação não é igual à nova senha.'); return }
    setEnviando(true)
    try {
      const u = await trocarSenha(atual, nova)
      setAtual(''); setNova(''); setConf('')
      if (obrigatoria) navegar(inicioDe(u), { replace: true })
      else setOk('Senha alterada.')
    } catch (err) { setErro(err.message) }
    setEnviando(false)
  }

  return (
    <AppShell
      titulo={obrigatoria ? 'Crie a sua senha' : 'Trocar senha'}
      descricao={obrigatoria
        ? 'A senha que você recebeu é provisória. Escolha uma senha só sua para continuar; a provisória deixa de valer.'
        : `Acesso de ${usuario.email}. Para mudar o e-mail ou as empresas vinculadas, fale com a Inorte.`}
    >
      <div className="wrap">
        <form className="card app-form-card" onSubmit={enviar}>
          <CampoSenha id="atual" rotulo={obrigatoria ? 'Senha provisória' : 'Senha atual'} valor={atual} onChange={setAtual} autoComplete="current-password" />
          <CampoSenha id="nova" rotulo="Nova senha" valor={nova} onChange={setNova} autoComplete="new-password" dica={REGRA_SENHA} />
          <CampoSenha id="conf" rotulo="Confirme a nova senha" valor={conf} onChange={setConf} autoComplete="new-password" />
          <Aviso>{erro}</Aviso>
          <Aviso tipo="ok">{ok}</Aviso>
          <button type="submit" className="btn btn-azul" disabled={enviando || !atual || !nova || !conf}>
            {enviando ? 'Salvando…' : 'Salvar nova senha'}
          </button>
        </form>
      </div>
    </AppShell>
  )
}
