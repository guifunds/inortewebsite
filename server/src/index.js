import { config } from './config.js'
import { criarApp } from './app.js'
import { pool } from './db.js'

const app = await criarApp()

try {
  await app.listen({ host: config.host, port: config.porta })
} catch (e) {
  app.log.error(e)
  process.exit(1)
}

// Encerramento limpo (systemd envia SIGTERM ao reiniciar o serviço).
for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, async () => {
    await app.close()
    await pool.end()
    process.exit(0)
  })
}
