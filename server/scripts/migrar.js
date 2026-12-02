/* Cria as tabelas a partir de db/schema.sql (só se o banco ainda estiver vazio). */
import { readFile } from 'node:fs/promises'
import { conectarAdmin } from './_db-admin.js'

const c = await conectarAdmin()
try {
  const { rows } = await c.query("SELECT to_regclass('public.usuarios') AS t")
  if (rows[0].t) {
    console.log('As tabelas já existem. Nada a fazer.')
  } else {
    const sql = await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8')
    await c.query('BEGIN')
    await c.query(sql)
    await c.query('COMMIT')
    console.log('Tabelas criadas.')
  }
} catch (e) {
  await c.query('ROLLBACK').catch(() => {})
  console.error('Falhou:', e.message)
  process.exitCode = 1
} finally {
  await c.end()
}
