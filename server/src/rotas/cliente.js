import { q, transacao, auditar } from '../db.js'
import { falha } from '../seguranca.js'
import { LOGADO } from '../sessao.js'
import { SQL_EMPRESAS, SQL_RELATORIOS, empresaParaFront, relatorioParaFront } from '../modelos.js'
// Mesmo motor de cálculo do site: o resumo do relatório é calculado aqui, no servidor.
import { ROTULOS, indicadores } from '../../../src/lib/cbs.js'

const corpoPedido = {
  type: 'object', additionalProperties: false,
  required: ['empresaId', 'parametros', 'P', 't', 'neg', 'rec'],
  properties: {
    empresaId: { type: 'string', maxLength: 40 },
    parametros: { type: 'object', maxProperties: 10, additionalProperties: { type: 'number', minimum: 0, maximum: 0.9999 } },
    P: { type: 'number', exclusiveMinimum: 0, maximum: 1e10 },
    t: { type: 'number', minimum: 0.05, maximum: 0.3 },
    neg: { type: 'number', minimum: 0, maximum: 0.5 },
    rec: { type: 'number', minimum: 0, maximum: 1e11 },
    destinatario: { type: 'string', maxLength: 120 },
    mensagem: { type: 'string', maxLength: 800 },
  },
}
const paramId = { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } }

/** Empresas que o usuário pode simular (admin: todas). */
async function empresasDoUsuario(usuario) {
  const { rows } = usuario.papel === 'admin'
    ? await q(`${SQL_EMPRESAS} ORDER BY e.regime, e.nome`)
    : await q(`${SQL_EMPRESAS} AND e.id IN (SELECT empresa_id FROM usuario_empresas WHERE usuario_id = $1) ORDER BY e.regime, e.nome`, [usuario.id])
  return rows
}

export default async function rotasCliente(app) {
  app.get('/empresas', { preHandler: LOGADO }, async (req) => (await empresasDoUsuario(req.usuario)).map(empresaParaFront))

  /* Pedido de relatório: guarda a "fotografia" validada da simulação. */
  app.post('/relatorios', {
    preHandler: LOGADO,
    schema: { body: corpoPedido },
    config: { rateLimit: { max: 30, timeWindow: '1 hour' } },
  }, async (req) => {
    const b = req.body
    const e = (await empresasDoUsuario(req.usuario)).find((x) => x.id === b.empresaId)
    if (!e) falha(403, 'Empresa não vinculada ao seu acesso.')

    // Só os parâmetros do regime da empresa, todos obrigatórios.
    const chaves = ROTULOS[e.regime].map(([k]) => k)
    if (Object.keys(b.parametros).length !== chaves.length || chaves.some((k) => typeof b.parametros[k] !== 'number')) {
      falha(400, 'Parâmetros da empresa incompletos.')
    }
    const parametros = Object.fromEntries(chaves.map((k) => [k, b.parametros[k]]))
    if (e.parametros.exc !== undefined) parametros.exc = e.parametros.exc // dado interno, não editável
    const empresa = { id: e.id, nome: e.nome, reg: e.regime, ...(e.anexo ? { anexo: e.anexo } : {}), ...parametros }
    const alterados = chaves.some((k) => Math.abs((e.parametros[k] ?? 0) - parametros[k]) > 1e-9)

    const simulacao = { empresa, P: b.P, t: b.t, neg: b.neg, rec: e.regime === 'LP' ? b.rec : 0 }
    const ind = indicadores(simulacao)
    if (![ind.perda, ind.reajuste, ind.tomador].every(Number.isFinite)) falha(400, 'Os valores informados não geram um cálculo válido.')
    const resumo = { perda: ind.perda, reajuste: ind.reajuste, tomador: ind.tomador }

    const id = await transacao(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO relatorios (codigo, usuario_id, empresa_id, simulacao, resumo, parametros_alterados, destinatario, mensagem)
         VALUES ('CBS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('relatorios_codigo_seq')::text, 4, '0'),
                 $1, $2, $3, $4, $5, $6, $7)
         RETURNING id, codigo`,
        [req.usuario.id, e.id, simulacao, resumo, alterados, (b.destinatario || '').trim() || null, (b.mensagem || '').trim() || null],
      )
      await auditar(c, { usuarioId: req.usuario.id, acao: 'solicitar_relatorio', alvo: rows[0].id, detalhes: { codigo: rows[0].codigo }, ip: req.ip })
      return rows[0].id
    })
    const { rows } = await q(`${SQL_RELATORIOS} WHERE r.id = $1`, [id])
    return relatorioParaFront(rows[0])
  })

  app.get('/relatorios', { preHandler: LOGADO }, async (req) => {
    const { rows } = await q(`${SQL_RELATORIOS} WHERE r.usuario_id = $1 ORDER BY r.criado_em DESC LIMIT 500`, [req.usuario.id])
    return rows.map((r) => relatorioParaFront(r))
  })

  app.get('/relatorios/:id', { preHandler: LOGADO, schema: { params: paramId } }, async (req) => {
    const { rows } = await q(`${SQL_RELATORIOS} WHERE r.id = $1`, [req.params.id])
    const r = rows[0]
    // Mesmo erro para "não existe" e "não é seu": não revela relatórios de outros clientes.
    if (!r || (req.usuario.papel !== 'admin' && r.usuario_id !== req.usuario.id)) falha(404, 'Relatório não encontrado.')
    return relatorioParaFront(r)
  })

  app.post('/relatorios/:id/cancelar', { preHandler: LOGADO, schema: { params: paramId } }, async (req) => {
    const { rowCount } = await q(
      `UPDATE relatorios SET status = 'cancelado', decidido_em = now()
        WHERE id = $1 AND usuario_id = $2 AND status = 'pendente'`,
      [req.params.id, req.usuario.id],
    )
    if (!rowCount) falha(409, 'Só é possível cancelar pedidos seus que ainda estão em análise.')
    await auditar(null, { usuarioId: req.usuario.id, acao: 'cancelar_relatorio', alvo: req.params.id, ip: req.ip })
    const { rows } = await q(`${SQL_RELATORIOS} WHERE r.id = $1`, [req.params.id])
    return relatorioParaFront(rows[0])
  })
}
