import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import { config } from './config.js'
import { ErroHttp } from './seguranca.js'
import rotasSessao from './rotas/sessao.js'
import rotasCliente from './rotas/cliente.js'
import rotasAdmin from './rotas/admin.js'
import rotasPublico from './rotas/publico.js'

export async function criarApp() {
  const app = Fastify({
    trustProxy: config.trustProxy, // quem informa o IP real do visitante (veja TRUST_PROXY)
    bodyLimit: 64 * 1024,          // nenhuma requisição legítima passa de alguns KB
    logger: {
      level: config.producao ? 'info' : 'debug',
      // nunca registrar senha, cookie de sessão ou token
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]', 'body.senha', 'body.atual', 'body.nova'],
    },
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false, allErrors: false } },
  })

  await app.register(cookie)
  // A API só responde JSON; cabeçalhos de segurança do site ficam no Nginx (deploy/nginx.conf).
  await app.register(helmet, { contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } })
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    errorResponseBuilder: (_req, ctx) => ({ statusCode: ctx.statusCode, erro: 'Muitas requisições em pouco tempo. Aguarde um instante e tente de novo.' }),
  })

  // Proteção contra requisições forjadas por outros sites (CSRF):
  // toda ação que altera dados precisa vir do próprio site, com o cabeçalho
  // X-Requested-With, que outro site não consegue enviar sem permissão (não há CORS liberado).
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    reply.header('x-vercel-enable-rewrite-caching', '0') // a Vercel nunca guarda respostas da API
    if (req.method === 'GET' || req.method === 'HEAD') return
    const origem = req.headers.origin
    if (req.headers['x-requested-with'] !== 'inorte' || (origem && origem !== config.origem)) {
      throw new ErroHttp(403, 'Requisição recusada.')
    }
  })

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ErroHttp) return reply.status(err.status).send({ erro: err.message })
    if (err.validation) return reply.status(400).send({ erro: 'Dados inválidos. Confira os campos e tente de novo.' })
    if (err.statusCode === 429) return reply.status(429).send({ erro: err.erro || 'Muitas tentativas. Aguarde e tente de novo.' })
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ erro: 'Requisição inválida.' })
    req.log.error(err)
    return reply.status(500).send({ erro: 'Erro interno. Tente novamente em instantes.' })
  })
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ erro: 'Não encontrado.' }))

  await app.register(rotasSessao, { prefix: '/api' })
  await app.register(rotasCliente, { prefix: '/api' })
  await app.register(rotasAdmin, { prefix: '/api/admin' })
  await app.register(rotasPublico, { prefix: '/api/publico' })
  app.get('/api/saude', async () => ({ ok: true }))

  return app
}
