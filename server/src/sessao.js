import { config } from './config.js'
import { q } from './db.js'
import { falha, sha256, tokenAleatorio } from './seguranca.js'

/*
 * Sessão no servidor + cookie:
 * - o navegador guarda só um token aleatório num cookie httpOnly (o
 *   JavaScript da página não consegue ler, então um script malicioso não rouba);
 * - em produção o cookie usa o prefixo __Host-: só HTTPS, sem domínio, path /;
 * - SameSite=Lax + checagem de origem (app.js) bloqueiam ações vindas de
 *   outros sites;
 * - o banco guarda só o hash do token: um vazamento do banco não dá acesso;
 * - a sessão expira por tempo máximo e por inatividade.
 */
export const COOKIE = config.producao ? '__Host-inorte_sessao' : 'inorte_sessao'

const opcoesCookie = () => ({
  httpOnly: true,
  secure: config.producao,
  sameSite: 'lax',
  path: '/',
  maxAge: config.sessaoHoras * 3600,
})

export async function criarSessao(req, reply, usuarioId) {
  // Descarta a sessão anterior deste navegador, se houver (evita fixação de sessão).
  const anterior = req.cookies[COOKIE]
  if (anterior) await q('DELETE FROM sessoes WHERE token_hash = $1', [sha256(anterior)])

  const token = tokenAleatorio()
  await q(
    `INSERT INTO sessoes (token_hash, usuario_id, expira_em, ip, user_agent)
     VALUES ($1, $2, now() + make_interval(hours => $3), $4, $5)`,
    [sha256(token), usuarioId, config.sessaoHoras, req.ip, String(req.headers['user-agent'] || '').slice(0, 300)],
  )
  reply.setCookie(COOKIE, token, opcoesCookie())
}

export async function encerrarSessao(req, reply) {
  const token = req.cookies[COOKIE]
  if (token) await q('DELETE FROM sessoes WHERE token_hash = $1', [sha256(token)])
  reply.clearCookie(COOKIE, { path: '/' })
}

/** Encerra todas as sessões de um usuário (menos, opcionalmente, a atual). */
export function encerrarOutrasSessoes(usuarioId, tokenManter) {
  return tokenManter
    ? q('DELETE FROM sessoes WHERE usuario_id = $1 AND token_hash <> $2', [usuarioId, sha256(tokenManter)])
    : q('DELETE FROM sessoes WHERE usuario_id = $1', [usuarioId])
}

/* ------------------------------ Guardas ------------------------------- */

/** preHandler: exige sessão válida e carrega req.usuario. */
export async function autenticar(req) {
  const token = req.cookies[COOKIE]
  if (!token || token.length > 100) falha(401, 'Sua sessão expirou. Entre novamente.')
  const { rows } = await q(
    `SELECT u.id, u.nome, u.email, u.papel, u.trocar_senha, s.ultimo_uso
       FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = $1
        AND s.expira_em > now()
        AND s.ultimo_uso > now() - make_interval(mins => $2)
        AND u.ativo`,
    [sha256(token), config.sessaoInativaMin],
  )
  if (!rows[0]) falha(401, 'Sua sessão expirou. Entre novamente.')
  const u = rows[0]
  // Renova o "último uso" no máximo uma vez por minuto (evita escrita a cada clique).
  if (Date.now() - new Date(u.ultimo_uso).getTime() > 60_000) {
    await q('UPDATE sessoes SET ultimo_uso = now() WHERE token_hash = $1', [sha256(token)])
  }
  req.usuario = { id: u.id, nome: u.nome, email: u.email, papel: u.papel, trocarSenha: u.trocar_senha }
}

/** preHandler: bloqueia tudo (menos trocar a senha) enquanto a senha for provisória. */
export async function senhaDefinitiva(req) {
  if (req.usuario?.trocarSenha) falha(403, 'Troque a senha provisória antes de continuar.')
}

export async function somenteAdmin(req) {
  if (req.usuario?.papel !== 'admin') falha(403, 'Você não tem permissão para isso.')
}

/** Combinações usadas nas rotas. */
export const LOGADO = [autenticar, senhaDefinitiva]
export const ADMIN = [autenticar, senhaDefinitiva, somenteAdmin]
