/*
 * Carrega o Grupo Usinlok e Queiroz e as 7 empresas com os parâmetros do
 * Anexo I do parecer (src/lib/cbs.js).
 *   npm run carregar-empresas              -> só insere as que não existem
 *   npm run carregar-empresas -- --atualizar -> também sobrescreve os parâmetros
 */
import { conectarAdmin } from './_db-admin.js'
import { EMPRESAS, ROTULOS } from '../../src/lib/cbs.js'

const GRUPO = 'Grupo Usinlok e Queiroz'
const atualizar = process.argv.includes('--atualizar')

const c = await conectarAdmin()
try {
  await c.query('BEGIN')
  const g = await c.query(
    'INSERT INTO grupos (nome) VALUES ($1) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id',
    [GRUPO],
  )
  for (const e of EMPRESAS) {
    const chaves = ROTULOS[e.reg].map(([k]) => k).concat(e.exc !== undefined ? ['exc'] : [])
    const parametros = Object.fromEntries(chaves.map((k) => [k, e[k]]))
    const r = await c.query(
      `INSERT INTO empresas (id, grupo_id, nome, regime, anexo, parametros)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO ${atualizar ? 'UPDATE SET nome = EXCLUDED.nome, regime = EXCLUDED.regime, anexo = EXCLUDED.anexo, parametros = EXCLUDED.parametros, atualizado_em = now()' : 'NOTHING'}`,
      [e.id, g.rows[0].id, e.nome, e.reg, e.anexo || null, parametros],
    )
    console.log(`${e.nome}: ${r.rowCount ? (atualizar ? 'gravada' : 'inserida') : 'já existia'}`)
  }
  await c.query('COMMIT')
} catch (e) {
  await c.query('ROLLBACK').catch(() => {})
  console.error('Falhou:', e.message)
  process.exitCode = 1
} finally {
  await c.end()
}
