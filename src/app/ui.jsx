import { useCallback, useEffect, useRef, useState } from 'react'

export const STATUS = {
  pendente: { rotulo: 'Em análise', cls: 'st-pend' },
  aprovado: { rotulo: 'Aprovado', cls: 'st-ok' },
  recusado: { rotulo: 'Recusado', cls: 'st-no' },
  revogado: { rotulo: 'Link desativado', cls: 'st-off' },
  cancelado: { rotulo: 'Cancelado', cls: 'st-off' },
}

export function Status({ s }) {
  const x = STATUS[s] || { rotulo: s, cls: '' }
  return <span className={`st ${x.cls}`}>{x.rotulo}</span>
}

export const dataBR = (iso, hora = true) => iso
  ? new Date(iso).toLocaleString('pt-BR', hora ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'long' })
  : '–'

/** Carrega dados assíncronos com estado de carregamento/erro e função para recarregar. */
export function useCarregar(fn, deps = []) {
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true })
  const carregar = useCallback(() => {
    setEstado((s) => ({ ...s, carregando: true }))
    return fn().then((dados) => setEstado({ dados, erro: null, carregando: false }), (e) => setEstado({ dados: null, erro: e.message, carregando: false }))
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { carregar() }, [carregar])
  return { ...estado, recarregar: carregar }
}

export function Aviso({ tipo = 'erro', children }) {
  if (!children) return null
  return <p className={`app-aviso ${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>{children}</p>
}

export function CampoSenha({ id, rotulo, valor, onChange, autoComplete, dica }) {
  const [ver, setVer] = useState(false)
  return (
    <label htmlFor={id}>
      {rotulo}
      <span className="app-senha">
        <input id={id} type={ver ? 'text' : 'password'} value={valor} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required />
        <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}>{ver ? 'Ocultar' : 'Mostrar'}</button>
      </span>
      {dica && <small className="app-dica">{dica}</small>}
    </label>
  )
}

export function Modal({ titulo, aberto, onFechar, children }) {
  const fecharRef = useRef(onFechar)
  fecharRef.current = onFechar
  useEffect(() => {
    if (!aberto) return
    const esc = (e) => { if (e.key === 'Escape') fecharRef.current() }
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aberto])
  if (!aberto) return null
  return (
    <div className="app-modal" role="dialog" aria-modal="true" aria-label={titulo} onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar() }}>
      <div className="app-modal-box card">
        <div className="app-modal-head">
          <h2 className="h4">{titulo}</h2>
          <button type="button" className="app-x" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Copia texto e mostra confirmação temporária no próprio botão. */
export function BotaoCopiar({ texto, rotulo = 'Copiar', className = 'btn sm btn-ghost' }) {
  const [ok, setOk] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1800) } catch { window.prompt('Copie o texto:', texto) }
  }
  return <button type="button" className={className} onClick={copiar}>{ok ? 'Copiado' : rotulo}</button>
}
