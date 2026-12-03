/* Configuração lida do ambiente (.env). Falha cedo se faltar algo essencial. */

function obrigatoria(nome) {
  const v = process.env[nome]
  if (!v) throw new Error(`Variável de ambiente ${nome} não definida. Veja server/.env.example.`)
  return v
}
const numero = (nome, padrao) => {
  const v = Number(process.env[nome] ?? padrao)
  if (!Number.isFinite(v) || v <= 0) throw new Error(`Variável ${nome} inválida.`)
  return v
}

export const config = {
  producao: process.env.NODE_ENV === 'production',
  host: process.env.HOST || '127.0.0.1',
  porta: numero('PORT', 3001),
  origem: obrigatoria('APP_ORIGIN').replace(/\/+$/, ''),
  databaseUrl: obrigatoria('DATABASE_URL'),
  databaseUrlAdmin: process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL,
  sessaoHoras: numero('SESSAO_HORAS', 8),
  sessaoInativaMin: numero('SESSAO_INATIVA_MIN', 120),
  linkDias: numero('LINK_DIAS', 90),
  // Quem pode informar o IP real do visitante (X-Forwarded-For):
  // '127.0.0.1' = Nginx da VPS (padrão); 'true' = Render/Vercel; 'false' = ninguém.
  trustProxy: ((v) => (v === 'true' ? true : v === 'false' ? false : v))(process.env.TRUST_PROXY || '127.0.0.1'),
}

if (config.producao && !config.origem.startsWith('https://')) {
  throw new Error('Em produção, APP_ORIGIN precisa começar com https://')
}
