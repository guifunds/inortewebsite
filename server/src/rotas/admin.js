import { config } from '../config.js'
import { q, transacao, auditar } from '../db.js'
import { falha, hashSenha, senhaProvisoria, tokenAleatorio } from '../seguranca.js'
import { ADMIN, encerrarOutrasSessoes } from '../sessao.js'
import { SQL_EMPRESAS, SQL_RELATORIOS, SQL_USUARIOS, buscarUsuario, empresaParaFront, relatorioParaFront, usuarioParaFront } from '../modelos.js'

const paramId = { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } }
const listaEmpresas = { type: 'array', minItems: 1, maxItems: 200, uniqueItems: true, items: { type: 'string', maxLength: 40 } }

async function relatorio(id) {
  const { rows } = await q(`${SQL_RELATORIOS} WHERE r.id = $1`, [id])
  return relatorioParaFront(rows[0])
}

/** Confere se todas as empresas existem e estão ativas. */
async function validarEmpresas(c, ids) {
  const { rows } = await c.query('SELECT id FROM empresas WHERE ativa AND id = ANY($1)', [ids])
  if (rows.length !== ids.length) falha(400, 'Alguma empresa escolhida não existe.')
}

/** Só acessos de cliente podem ser alterados pela tela (admins: só pelo servidor). */
async function clienteOuFalha(c, id) {
  const { rows } = await c.query("SELECT id FROM usuarios WHERE id = $1 AND papel = 'cliente'", [id])
  if (!rows[0]) falha(404, 'Acesso não encontrado.')
}

export default async function rotasAdmin(app) {
  // Todas as rotas deste arquivo exigem administrador com senha definitiva.
  app.addHook('preHandler', async (req) => { for (const g of ADMIN) await g(req) })

  /* ------------------------------ Relatórios ------------------------------ */

  app.get('/relatorios', async () => {
    const { rows } = await q(`${SQL_RELATORIOS} ORDER BY r.criado_em DESC LIMIT 1000`)
    return rows.map((r) => relatorioParaFront(r))
  })

  app.post('/relatorios/:id/aprovar', {
    schema: { params: paramId, body: { type: 'object', additionalProperties: false, properties: { parecer: { type: 'string', maxLength: 1200 } } } },
  }, async (req) => {
    // O WHERE status = 'pendente' evita aprovar duas vezes ou aprovar algo já recusado.
    const { rowCount } = await q(
      `UPDATE relatorios
          SET status = 'aprovado', parecer = $2, decidido_em = now(), decidido_por = $3,
              token_publico = $4, link_expira_em = now() + make_interval(days => $5)
        WHERE id = $1 AND status = 'pendente'`,
      [req.params.id, (req.body?.parecer || '').trim() || null, req.usuario.id, tokenAleatorio(), config.linkDias],
    )
    if (!rowCount) falha(409, 'Este pedido não está mais em análise.')
    await auditar(null, { usuarioId: req.usuario.id, acao: 'aprovar_relatorio', alvo: req.params.id, ip: req.ip })
    return relatorio(req.params.id)
  })

  app.post('/relatorios/:id/recusar', {
    schema: { params: paramId, body: { type: 'object', additionalProperties: false, required: ['motivo'], properties: { motivo: { type: 'string', minLength: 1, maxLength: 1200 } } } },
  }, async (req) => {
    const motivo = req.body.motivo.trim()
    if (!motivo) falha(400, 'Informe o motivo para o cliente.')
    const { rowCount } = await q(
      `UPDATE relatorios SET status = 'recusado', motivo = $2, decidido_em = now(), decidido_por = $3
        WHERE id = $1 AND status = 'pendente'`,
      [req.params.id, motivo, req.usuario.id],
    )
    if (!rowCount) falha(409, 'Este pedido não está mais em análise.')
    await auditar(null, { usuarioId: req.usuario.id, acao: 'recusar_relatorio', alvo: req.params.id, ip: req.ip })
    return relatorio(req.params.id)
  })

  app.post('/relatorios/:id/revogar', { schema: { params: paramId } }, async (req) => {
    const { rowCount } = await q(
      `UPDATE relatorios SET status = 'revogado', token_publico = NULL, revogado_em = now(), revogado_por = $2
        WHERE id = $1 AND status = 'aprovado'`,
      [req.params.id, req.usuario.id],
    )
    if (!rowCount) falha(409, 'Só relatórios aprovados têm link.')
    await auditar(null, { usuarioId: req.usuario.id, acao: 'revogar_link', alvo: req.params.id, ip: req.ip })
    return relatorio(req.params.id)
  })

  /* ------------------------------- Acessos -------------------------------- */

  app.get('/empresas', async () => (await q(`${SQL_EMPRESAS} ORDER BY g.nome, e.regime, e.nome`)).rows.map(empresaParaFront))

  app.get('/usuarios', async () => {
    const { rows } = await q(`${SQL_USUARIOS} GROUP BY u.id ORDER BY u.papel, u.nome`)
    return rows.map(usuarioParaFront)
  })

  /** Cria acesso de cliente já vinculado às empresas. A senha provisória volta UMA vez e não é guardada. */
  app.post('/usuarios', {
    schema: {
      body: {
        type: 'object', additionalProperties: false, required: ['nome', 'email', 'empresas'],
        properties: {
          nome: { type: 'string', minLength: 1, maxLength: 120 },
          email: { type: 'string', minLength: 3, maxLength: 200 },
          empresas: listaEmpresas,
        },
      },
    },
  }, async (req) => {
    const nome = req.body.nome.trim()
    const email = req.body.email.trim().toLowerCase()
    if (!nome) falha(400, 'Informe o nome.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falha(400, 'E-mail inválido.')
    const senha = senhaProvisoria()
    const hash = await hashSenha(senha)

    const id = await transacao(async (c) => {
      await validarEmpresas(c, req.body.empresas)
      const existe = await c.query('SELECT 1 FROM usuarios WHERE email = $1', [email])
      if (existe.rowCount) falha(409, 'Já existe um acesso com este e-mail.')
      const { rows } = await c.query(
        `INSERT INTO usuarios (nome, email, senha_hash, papel, trocar_senha, criado_por)
         VALUES ($1, $2, $3, 'cliente', true, $4) RETURNING id`,
        [nome, email, hash, req.usuario.id],
      )
      await c.query('INSERT INTO usuario_empresas (usuario_id, empresa_id) SELECT $1, unnest($2::text[])', [rows[0].id, req.body.empresas])
      await auditar(c, { usuarioId: req.usuario.id, acao: 'criar_usuario', alvo: rows[0].id, detalhes: { email, empresas: req.body.empresas }, ip: req.ip })
      return rows[0].id
    })
    return { usuario: await buscarUsuario(id), senhaProvisoria: senha }
  })

  /** Gera nova senha provisória e derruba as sessões abertas do cliente. */
  app.post('/usuarios/:id/senha', { schema: { params: paramId } }, async (req) => {
    const senha = senhaProvisoria()
    const hash = await hashSenha(senha)
    await transacao(async (c) => {
      await clienteOuFalha(c, req.params.id)
      await c.query(
        'UPDATE usuarios SET senha_hash = $2, trocar_senha = true, tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = $1',
        [req.params.id, hash],
      )
      await auditar(c, { usuarioId: req.usuario.id, acao: 'redefinir_senha', alvo: req.params.id, ip: req.ip })
    })
    await encerrarOutrasSessoes(req.params.id)
    return { usuario: await buscarUsuario(req.params.id), senhaProvisoria: senha }
  })

  app.patch('/usuarios/:id', {
    schema: {
      params: paramId,
      body: {
        type: 'object', additionalProperties: false, minProperties: 1,
        properties: { ativo: { type: 'boolean' }, empresas: listaEmpresas },
      },
    },
  }, async (req) => {
    const { ativo, empresas } = req.body
    await transacao(async (c) => {
      await clienteOuFalha(c, req.params.id)
      if (empresas) {
        await validarEmpresas(c, empresas)
        await c.query('DELETE FROM usuario_empresas WHERE usuario_id = $1', [req.params.id])
        await c.query('INSERT INTO usuario_empresas (usuario_id, empresa_id) SELECT $1, unnest($2::text[])', [req.params.id, empresas])
      }
      if (ativo !== undefined) await c.query('UPDATE usuarios SET ativo = $2 WHERE id = $1', [req.params.id, ativo])
      await auditar(c, { usuarioId: req.usuario.id, acao: 'alterar_usuario', alvo: req.params.id, detalhes: req.body, ip: req.ip })
    })
    if (ativo === false) await encerrarOutrasSessoes(req.params.id) // desativado sai na hora
    return buscarUsuario(req.params.id)
  })

  /* Trilha de auditoria (últimos registros). */
  app.get('/auditoria', async () => {
    const { rows } = await q(
      `SELECT a.id, a.acao, a.alvo, a.detalhes, a.ip, a.criado_em, u.nome AS usuario_nome
         FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id
        ORDER BY a.criado_em DESC LIMIT 300`,
    )
    return rows
  })
}
