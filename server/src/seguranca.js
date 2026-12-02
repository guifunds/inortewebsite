import crypto from 'node:crypto'
import argon2 from 'argon2'

/* -------------------------------- Erros -------------------------------- */

/** Erro com status HTTP e mensagem que pode ser mostrada ao usuário. */
export class ErroHttp extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status }
}
export const falha = (status, mensagem) => { throw new ErroHttp(status, mensagem) }

/* ------------------------------- Senhas -------------------------------- */

// argon2id com os parâmetros mínimos recomendados pela OWASP.
const ARGON = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }

export const hashSenha = (senha) => argon2.hash(senha, ARGON)

let hashFicticio = null
/**
 * Confere a senha. Se o usuário não existe (hash nulo), faz uma verificação
 * fictícia de mesmo custo, para o tempo de resposta não revelar quais
 * e-mails estão cadastrados.
 */
export async function conferirSenha(hash, senha) {
  if (!hash) {
    hashFicticio ||= await argon2.hash(crypto.randomUUID(), ARGON)
    await argon2.verify(hashFicticio, String(senha)).catch(() => false)
    return false
  }
  try { return await argon2.verify(hash, String(senha)) } catch { return false }
}

export const REGRA_SENHA = 'Mínimo de 10 caracteres, com letras e números.'
export const senhaValida = (s) =>
  typeof s === 'string' && s.length >= 10 && s.length <= 200 && /[a-zA-Z]/.test(s) && /\d/.test(s)

/** Senha provisória legível (sem 0/O, 1/l), com letras e números garantidos. */
export function senhaProvisoria() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const digitos = '23456789'
  const todos = letras + digitos
  let s = ''
  for (let i = 0; i < 12; i++) s += todos[crypto.randomInt(todos.length)]
  s = s.slice(0, 10) + letras[crypto.randomInt(letras.length)] + digitos[crypto.randomInt(digitos.length)]
  return `${s.slice(0, 6)}-${s.slice(6)}`
}

/* ------------------------------- Tokens -------------------------------- */

/** Token aleatório de 256 bits, seguro para URL. */
export const tokenAleatorio = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url')
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
export const FORMATO_TOKEN = /^[A-Za-z0-9_-]{32,64}$/
