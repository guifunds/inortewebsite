/* Apaga sessões vencidas. Agendado no cron diário (ver deploy/VPS.md). */
import { conectarAdmin } from './_db-admin.js'

const c = await conectarAdmin()
try {
  const r = await c.query('DELETE FROM sessoes WHERE expira_em < now()')
  console.log(`${r.rowCount} sessões vencidas removidas.`)
} finally {
  await c.end()
}
