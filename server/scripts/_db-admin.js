import pg from 'pg'

/** Conexão com o usuário dono do banco (DATABASE_URL_ADMIN), usada só pelos scripts. */
export async function conectarAdmin() {
  const url = process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL
  if (!url) throw new Error('Defina DATABASE_URL_ADMIN (ou DATABASE_URL) no .env')
  const c = new pg.Client({ connectionString: url })
  await c.connect()
  return c
}
