import pg from 'pg'
import { config } from './config.js'

// Sempre consultas parametrizadas ($1, $2...): nunca montar SQL com texto do usuário.
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 10_000,
})

export const q = (texto, params) => pool.query(texto, params)

/** Executa fn dentro de uma transação; desfaz tudo se algo falhar. */
export async function transacao(fn) {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const r = await fn(c)
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}

/** Registro de auditoria. Nunca grava senhas nem tokens. */
export function auditar(cliente, { usuarioId = null, acao, alvo = null, detalhes = null, ip = null }) {
  return (cliente || pool).query(
    'INSERT INTO auditoria (usuario_id, acao, alvo, detalhes, ip) VALUES ($1, $2, $3, $4, $5)',
    [usuarioId, acao, alvo, detalhes, ip],
  )
}
