/* ==========================================================================
   Cliente da API da área de clientes (server/). Todas as regras de acesso e
   os cálculos dos relatórios são garantidos no servidor; aqui só chamamos.

   - Sessão: cookie httpOnly definido pelo servidor (o JavaScript não o lê).
   - Toda ação envia X-Requested-With: inorte (proteção contra CSRF no servidor).
   - Erros chegam como { erro: 'mensagem para o usuário' }.
   ========================================================================== */

export const REGRA_SENHA = 'Mínimo de 10 caracteres, com letras e números.'

/** Avisado quando o servidor responde 401: o AuthProvider limpa a sessão e manda para o login. */
export const EVENTO_SESSAO_EXPIRADA = 'inorte:sessao-expirada'

async function req(metodo, caminho, corpo) {
  let r
  try {
    r = await fetch(`/api${caminho}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'inorte', ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.')
  }
  if (r.status === 204) return null
  const dados = await r.json().catch(() => null)
  if (!r.ok) {
    const e = new Error(dados?.erro || 'Algo deu errado. Tente de novo em instantes.')
    e.status = r.status
    if (r.status === 401 && caminho !== '/sessao') window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA))
    throw e
  }
  return dados
}

/* -------------------------- Sessão e senha -------------------------- */

/** Usuário logado, ou null se não houver sessão. */
export async function sessaoAtual() {
  try { return await req('GET', '/sessao') } catch (e) { if (e.status === 401) return null; throw e }
}
export const entrar = (email, senha) => req('POST', '/sessao', { email, senha })
export const sair = () => req('DELETE', '/sessao').catch(() => null)
export const trocarSenha = (atual, nova) => req('PUT', '/sessao/senha', { atual, nova })

/* ------------------------------ Cliente ------------------------------ */

export const minhasEmpresas = () => req('GET', '/empresas')

/** Envia a simulação para análise. O servidor valida, recalcula e guarda a "fotografia". */
export function solicitarRelatorio({ empresa, P, t, neg, rec, destinatario, mensagem }) {
  const { id, nome, reg, anexo, grupo, exc, ...parametros } = empresa // eslint-disable-line no-unused-vars
  return req('POST', '/relatorios', {
    empresaId: id, parametros, P, t, neg, rec: rec || 0,
    destinatario: destinatario || '', mensagem: mensagem || '',
  })
}
export const meusPedidos = () => req('GET', '/relatorios')
export const pedido = (id) => req('GET', `/relatorios/${encodeURIComponent(id)}`)
export const cancelarPedido = (id) => req('POST', `/relatorios/${encodeURIComponent(id)}/cancelar`)
export const relatorioPublico = (token) => req('GET', `/publico/relatorios/${encodeURIComponent(token)}`)

/* --------------------------- Administração --------------------------- */

export const adminPedidos = () => req('GET', '/admin/relatorios')
export const aprovarPedido = (id, parecer) => req('POST', `/admin/relatorios/${encodeURIComponent(id)}/aprovar`, { parecer: parecer || '' })
export const recusarPedido = (id, motivo) => req('POST', `/admin/relatorios/${encodeURIComponent(id)}/recusar`, { motivo })
export const revogarLink = (id) => req('POST', `/admin/relatorios/${encodeURIComponent(id)}/revogar`)

export const adminUsuarios = () => req('GET', '/admin/usuarios')
export const adminEmpresas = () => req('GET', '/admin/empresas')
export const criarUsuario = ({ nome, email, empresas }) => req('POST', '/admin/usuarios', { nome, email, empresas })
export const redefinirSenha = (id) => req('POST', `/admin/usuarios/${encodeURIComponent(id)}/senha`)
export const alterarUsuario = (id, mudancas) => req('PATCH', `/admin/usuarios/${encodeURIComponent(id)}`, mudancas)
