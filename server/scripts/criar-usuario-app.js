/*
 * Cria (ou atualiza a senha de) o usuário de banco da aplicação, com
 * permissão só para ler e gravar dados — sem poder criar ou apagar tabelas.
 * Usuário e senha vêm de DATABASE_URL; a conexão usa DATABASE_URL_ADMIN.
 * Rodar ANTES de `npm run migrar` (as permissões valem para as tabelas novas).
 *   npm run criar-usuario-app
 */
import { conectarAdmin } from './_db-admin.js'

const app = new URL(process.env.DATABASE_URL)
const usuario = decodeURIComponent(app.username)
const senha = decodeURIComponent(app.password)
if (!/^[a-z_][a-z0-9_]{2,40}$/.test(usuario)) throw new Error('Nome de usuário inválido em DATABASE_URL')
if (senha.length < 20) throw new Error('Use uma senha com pelo menos 20 caracteres em DATABASE_URL')

const c = await conectarAdmin()
try {
  const dono = (await c.query('SELECT current_user AS u')).rows[0].u
  if (dono === usuario) throw new Error('DATABASE_URL e DATABASE_URL_ADMIN precisam ser usuários diferentes')
  const id = (n) => c.escapeIdentifier(n)
  const existe = (await c.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [usuario])).rowCount
  // CREATE/ALTER ROLE não aceita parâmetro ($1) na senha: escapeLiteral evita injeção.
  await c.query(`${existe ? 'ALTER' : 'CREATE'} ROLE ${id(usuario)} WITH LOGIN PASSWORD ${c.escapeLiteral(senha)}`)
  await c.query(`GRANT USAGE ON SCHEMA public TO ${id(usuario)}`)
  await c.query(`ALTER DEFAULT PRIVILEGES FOR ROLE ${id(dono)} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${id(usuario)}`)
  await c.query(`ALTER DEFAULT PRIVILEGES FOR ROLE ${id(dono)} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${id(usuario)}`)
  // Se as tabelas já existirem, aplica também a elas.
  await c.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${id(usuario)}`)
  await c.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${id(usuario)}`)
  console.log(`Usuário ${usuario} ${existe ? 'atualizado' : 'criado'} (só leitura e gravação de dados).`)
} catch (e) {
  console.error('Falhou:', e.message)
  process.exitCode = 1
} finally {
  await c.end()
}
