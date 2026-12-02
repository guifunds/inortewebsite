import { q } from '../db.js'
import { falha, FORMATO_TOKEN } from '../seguranca.js'
import { SQL_RELATORIOS, relatorioParaFront } from '../modelos.js'

export default async function rotasPublico(app) {
  /* Relatório aberto pelo link compartilhado: sem login, só aprovado, ativo e dentro da validade. */
  app.get('/relatorios/:token', {
    schema: { params: { type: 'object', required: ['token'], properties: { token: { type: 'string', maxLength: 64 } } } },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } }, // dificulta tentar adivinhar links
  }, async (req, reply) => {
    reply.header('X-Robots-Tag', 'noindex, nofollow')
    const erro = 'Este link não existe, expirou ou foi desativado pela Inorte.'
    if (!FORMATO_TOKEN.test(req.params.token)) falha(404, erro)
    const { rows } = await q(
      `${SQL_RELATORIOS}
        WHERE r.token_publico = $1 AND r.status = 'aprovado'
          AND (r.link_expira_em IS NULL OR r.link_expira_em > now())`,
      [req.params.token],
    )
    if (!rows[0]) falha(404, erro)
    return relatorioParaFront(rows[0], 'publico')
  })
}
