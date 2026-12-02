import { q, auditar } from '../db.js'
import { conferirSenha, falha, hashSenha, senhaValida, REGRA_SENHA } from '../seguranca.js'
import { autenticar, criarSessao, encerrarSessao, encerrarOutrasSessoes, COOKIE } from '../sessao.js'
import { buscarUsuario } from '../modelos.js'

const MAX_FALHAS = 5
const BLOQUEIO_MIN = 15

const corpoLogin = {
  type: 'object', additionalProperties: false, required: ['email', 'senha'],
  properties: { email: { type: 'string', minLength: 3, maxLength: 200 }, senha: { type: 'string', minLength: 1, maxLength: 200 } },
}
const corpoSenha = {
  type: 'object', additionalProperties: false, required: ['atual', 'nova'],
  properties: { atual: { type: 'string', minLength: 1, maxLength: 200 }, nova: { type: 'string', minLength: 1, maxLength: 200 } },
}

export default async function rotasSessao(app) {
  /* Login. Limite por IP (Fastify) + bloqueio por conta após várias senhas erradas. */
  app.post('/sessao', {
    schema: { body: corpoLogin },
    config: { rateLimit: { max: 10, timeWindow: '5 minutes' } },
  }, async (req, reply) => {
    const email = req.body.email.trim().toLowerCase()
    const { rows } = await q(
      'SELECT id, senha_hash, ativo, tentativas_falhas, bloqueado_ate FROM usuarios WHERE email = $1',
      [email],
    )
    const u = rows[0]

    if (u?.bloqueado_ate && new Date(u.bloqueado_ate) > new Date()) {
      await auditar(null, { usuarioId: u.id, acao: 'login_bloqueado', ip: req.ip })
      falha(429, `Acesso bloqueado por excesso de tentativas. Aguarde ${BLOQUEIO_MIN} minutos ou fale com a Inorte.`)
    }

    const ok = await conferirSenha(u?.senha_hash, req.body.senha)
    if (!ok) {
      if (u) {
        // Na 5ª senha errada seguida, bloqueia por 15 minutos e zera a contagem.
        const bloquear = u.tentativas_falhas + 1 >= MAX_FALHAS
        await q(
          `UPDATE usuarios SET tentativas_falhas = $2,
                  bloqueado_ate = CASE WHEN $3 THEN now() + make_interval(mins => $4) ELSE NULL END
            WHERE id = $1`,
          [u.id, bloquear ? 0 : u.tentativas_falhas + 1, bloquear, BLOQUEIO_MIN],
        )
      }
      await auditar(null, { usuarioId: u?.id, acao: 'login_falhou', detalhes: { email }, ip: req.ip })
      falha(401, 'E-mail ou senha incorretos.')
    }
    if (!u.ativo) falha(403, 'Este acesso está desativado. Fale com a Inorte.')

    await q('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL, ultimo_acesso = now() WHERE id = $1', [u.id])
    await criarSessao(req, reply, u.id)
    await auditar(null, { usuarioId: u.id, acao: 'login', ip: req.ip })
    return buscarUsuario(u.id)
  })

  app.get('/sessao', { preHandler: [autenticar] }, async (req) => buscarUsuario(req.usuario.id))

  app.delete('/sessao', async (req, reply) => {
    await encerrarSessao(req, reply)
    return reply.status(204).send()
  })

  /* Troca de senha (única rota liberada com senha provisória). */
  app.put('/sessao/senha', {
    preHandler: [autenticar],
    schema: { body: corpoSenha },
    config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
  }, async (req) => {
    const { atual, nova } = req.body
    const { rows } = await q('SELECT senha_hash FROM usuarios WHERE id = $1', [req.usuario.id])
    if (!(await conferirSenha(rows[0]?.senha_hash, atual))) falha(400, 'A senha atual não confere.')
    if (!senhaValida(nova)) falha(400, REGRA_SENHA)
    if (nova === atual) falha(400, 'A nova senha precisa ser diferente da atual.')
    const usuarioEmail = req.usuario.email.split('@')[0].toLowerCase()
    if (usuarioEmail.length >= 4 && nova.toLowerCase().includes(usuarioEmail)) falha(400, 'A senha não pode conter o seu e-mail.')

    await q('UPDATE usuarios SET senha_hash = $2, trocar_senha = false WHERE id = $1', [req.usuario.id, await hashSenha(nova)])
    // Quem tinha a senha antiga em outro aparelho é desconectado.
    await encerrarOutrasSessoes(req.usuario.id, req.cookies[COOKIE])
    await auditar(null, { usuarioId: req.usuario.id, acao: 'trocar_senha', ip: req.ip })
    return buscarUsuario(req.usuario.id)
  })
}
