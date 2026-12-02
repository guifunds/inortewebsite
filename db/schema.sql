-- ==========================================================================
-- Sistema de clientes Inorte — esquema PostgreSQL (VPS)
-- Espelha a camada simulada em src/lib/api.js. Cada função de lá vira uma
-- rota da API Node, que é a ÚNICA que fala com este banco (o banco não fica
-- exposto à internet).
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS citext;    -- e-mail sem diferenciar maiúsculas
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()

-- Grupos econômicos de clientes (ex.: Grupo Usinlok e Queiroz)
CREATE TABLE grupos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        text NOT NULL UNIQUE,
  criado_em   timestamptz NOT NULL DEFAULT now()
);

-- Empresas e parâmetros do simulador (Anexo I do parecer).
-- Os parâmetros ficam em JSONB porque mudam conforme o regime (LP x SN).
CREATE TABLE empresas (
  id          text PRIMARY KEY,                        -- 'jss', 'u3'... (usado no simulador)
  grupo_id    uuid NOT NULL REFERENCES grupos(id),
  nome        text NOT NULL,
  regime      text NOT NULL CHECK (regime IN ('LP', 'SN')),
  anexo       text,                                    -- só Simples
  parametros  jsonb NOT NULL,                          -- { iss, cr, irh, ir27, exc } ou { das, cdas, isd, efh, fcbs, cr }
  ativa       boolean NOT NULL DEFAULT true,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Acessos. Não existe cadastro aberto: clientes são criados pelo admin;
-- administradores são inseridos direto no banco (ver final do arquivo).
CREATE TABLE usuarios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome            text NOT NULL,
  email           citext NOT NULL UNIQUE,
  senha_hash      text NOT NULL,                       -- argon2id (nunca a senha em texto)
  papel           text NOT NULL DEFAULT 'cliente' CHECK (papel IN ('cliente', 'admin')),
  trocar_senha    boolean NOT NULL DEFAULT true,       -- senha provisória: troca obrigatória no 1º acesso
  ativo           boolean NOT NULL DEFAULT true,
  tentativas_falhas int NOT NULL DEFAULT 0,
  bloqueado_ate   timestamptz,                         -- bloqueio temporário após várias senhas erradas
  ultimo_acesso   timestamptz,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  criado_por      uuid REFERENCES usuarios(id)
);

-- Quais empresas cada cliente pode simular
CREATE TABLE usuario_empresas (
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  empresa_id  text NOT NULL REFERENCES empresas(id),
  PRIMARY KEY (usuario_id, empresa_id)
);

-- Sessões (cookie httpOnly com o token; aqui só o hash do token)
CREATE TABLE sessoes (
  token_hash  text PRIMARY KEY,
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criada_em   timestamptz NOT NULL DEFAULT now(),
  expira_em   timestamptz NOT NULL,                    -- limite absoluto da sessão
  ultimo_uso  timestamptz NOT NULL DEFAULT now(),      -- para expirar por inatividade
  ip          inet,
  user_agent  text
);
CREATE INDEX sessoes_usuario ON sessoes (usuario_id);
CREATE INDEX sessoes_expira ON sessoes (expira_em);

-- Numeração sequencial dos relatórios (CBS-2027-0001, CBS-2027-0002...)
CREATE SEQUENCE relatorios_codigo_seq;

-- Pedidos de relatório. "simulacao" é a fotografia imutável do que o
-- cliente enviou; o relatório aprovado é recalculado a partir dela.
CREATE TABLE relatorios (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo              text NOT NULL UNIQUE,            -- CBS-2027-0001
  usuario_id          uuid NOT NULL REFERENCES usuarios(id),
  empresa_id          text NOT NULL REFERENCES empresas(id),
  simulacao           jsonb NOT NULL,                  -- { empresa:{...parametros}, P, t, neg, rec }
  resumo              jsonb NOT NULL,                  -- { perda, reajuste, tomador } para listas
  parametros_alterados boolean NOT NULL DEFAULT false,
  destinatario        text,
  mensagem            text,
  status              text NOT NULL DEFAULT 'pendente'
                      CHECK (status IN ('pendente', 'aprovado', 'recusado', 'revogado', 'cancelado')),
  parecer             text,                            -- observação do admin (sai no documento)
  motivo              text,                            -- motivo da recusa (o cliente vê)
  decidido_em         timestamptz,
  decidido_por        uuid REFERENCES usuarios(id),
  token_publico       text UNIQUE,                     -- link /r/:token; NULL = sem link
  link_expira_em      timestamptz,
  revogado_em         timestamptz,
  revogado_por        uuid REFERENCES usuarios(id),
  pdf_caminho         text,                            -- PDF gerado no servidor ao aprovar
  criado_em           timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'recusado' OR motivo IS NOT NULL),
  CHECK (token_publico IS NULL OR status = 'aprovado')
);
CREATE INDEX relatorios_status ON relatorios (status, criado_em);
CREATE INDEX relatorios_usuario ON relatorios (usuario_id, criado_em DESC);

-- Trilha de auditoria: quem fez o quê (login, criação de acesso, aprovação...)
CREATE TABLE auditoria (
  id          bigserial PRIMARY KEY,
  usuario_id  uuid REFERENCES usuarios(id),
  acao        text NOT NULL,                           -- 'login', 'criar_usuario', 'aprovar_relatorio'...
  alvo        text,                                    -- id do objeto afetado
  detalhes    jsonb,
  ip          inet,
  criado_em   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_data ON auditoria (criado_em DESC);

-- --------------------------------------------------------------------------
-- Administradores: criados no servidor com `npm run criar-admin` (pasta
-- server/). O script gera uma senha provisória forte, grava só o hash
-- argon2id e obriga a troca no primeiro acesso. Não existe rota da API que
-- crie administrador.
-- --------------------------------------------------------------------------
