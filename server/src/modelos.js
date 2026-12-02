import { q } from './db.js'

/* Conversão entre linhas do banco e os objetos que o front usa. */

export const empresaParaFront = (e) => ({
  id: e.id, nome: e.nome, reg: e.regime, anexo: e.anexo || undefined, grupo: e.grupo_nome, ...e.parametros,
})

export const SQL_EMPRESAS = `
  SELECT e.id, e.nome, e.regime, e.anexo, e.parametros, g.nome AS grupo_nome
    FROM empresas e JOIN grupos g ON g.id = e.grupo_id
   WHERE e.ativa`

export const usuarioParaFront = (u) => ({
  id: u.id, nome: u.nome, email: u.email, papel: u.papel,
  empresas: u.empresas || [], trocarSenha: u.trocar_senha, ativo: u.ativo,
  criadoEm: u.criado_em, ultimoAcesso: u.ultimo_acesso,
})

export const SQL_USUARIOS = `
  SELECT u.id, u.nome, u.email, u.papel, u.trocar_senha, u.ativo, u.criado_em, u.ultimo_acesso,
         COALESCE(array_agg(ue.empresa_id ORDER BY ue.empresa_id) FILTER (WHERE ue.empresa_id IS NOT NULL), '{}') AS empresas
    FROM usuarios u LEFT JOIN usuario_empresas ue ON ue.usuario_id = u.id`

export async function buscarUsuario(id) {
  const { rows } = await q(`${SQL_USUARIOS} WHERE u.id = $1 GROUP BY u.id`, [id])
  return rows[0] ? usuarioParaFront(rows[0]) : null
}

export const SQL_RELATORIOS = `
  SELECT r.*, u.nome AS usuario_nome, d.nome AS decidido_por_nome, v.nome AS revogado_por_nome
    FROM relatorios r
    JOIN usuarios u ON u.id = r.usuario_id
    LEFT JOIN usuarios d ON d.id = r.decidido_por
    LEFT JOIN usuarios v ON v.id = r.revogado_por`

/**
 * Relatório para o front.
 * - 'interno' (dono ou admin): tudo, inclusive o link se estiver ativo.
 * - 'publico' (quem tem o link): só o conteúdo do documento, sem dados de
 *   quem pediu, mensagem interna ou motivo de recusa.
 */
export function relatorioParaFront(r, visao = 'interno') {
  const linkAtivo = r.status === 'aprovado' && r.token_publico && (!r.link_expira_em || new Date(r.link_expira_em) > new Date())
  const doc = {
    id: r.id, codigo: r.codigo, status: r.status, simulacao: r.simulacao,
    destinatario: r.destinatario || '', parecer: r.parecer || '',
    criadoEm: r.criado_em, decididoEm: r.decidido_em, decididoPor: r.decidido_por_nome || null,
  }
  if (visao === 'publico') return doc
  return {
    ...doc,
    usuarioId: r.usuario_id, usuarioNome: r.usuario_nome,
    mensagem: r.mensagem || '', motivo: r.motivo || '',
    parametrosAlterados: r.parametros_alterados, resumo: r.resumo,
    token: linkAtivo ? r.token_publico : null, linkExpiraEm: linkAtivo ? r.link_expira_em : null,
    revogadoEm: r.revogado_em, revogadoPor: r.revogado_por_nome || null,
  }
}
