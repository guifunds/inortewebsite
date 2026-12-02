/*
 * Cria um administrador direto no banco. Rodar no servidor:
 *   npm run criar-admin
 * Pergunta nome e e-mail, gera uma senha provisória forte, grava só o hash
 * (argon2id) e mostra a senha UMA vez. No 1º login o sistema exige a troca.
 */
import readline from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { conectarAdmin } from './_db-admin.js'
import { hashSenha, senhaProvisoria } from '../src/seguranca.js'

const rl = readline.createInterface({ input: stdin, output: stdout })
const nome = (await rl.question('Nome do administrador: ')).trim()
const email = (await rl.question('E-mail de acesso: ')).trim().toLowerCase()
rl.close()

if (!nome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Nome ou e-mail inválido.')
  process.exit(1)
}

const senha = senhaProvisoria()
const c = await conectarAdmin()
try {
  const { rows } = await c.query(
    `INSERT INTO usuarios (nome, email, senha_hash, papel, trocar_senha)
     VALUES ($1, $2, $3, 'admin', true)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [nome, email, await hashSenha(senha)],
  )
  if (!rows[0]) {
    console.error('Já existe um acesso com este e-mail.')
    process.exitCode = 1
  } else {
    await c.query("INSERT INTO auditoria (usuario_id, acao, detalhes) VALUES ($1, 'criar_admin', $2)", [rows[0].id, { via: 'script' }])
    console.log('\nAdministrador criado.')
    console.log(`E-mail: ${email}`)
    console.log(`Senha provisória: ${senha}`)
    console.log('Anote agora: ela não fica guardada. No primeiro acesso o sistema pede uma senha nova.\n')
  }
} finally {
  await c.end()
}
