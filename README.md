# Inorte — Contabilidade e Gestão Empresarial

Site institucional em React (Vite + React Router), pronto para deploy na Vercel.

## Rodar localmente

```bash
npm install
npm run dev
```

Abre em http://localhost:5173

## Deploy na Vercel

1. Suba esta pasta para um repositório no GitHub (ou GitLab/Bitbucket).
2. Na Vercel: **Add New Project** → importe o repositório.
3. A Vercel detecta Vite automaticamente (build: `npm run build`, output: `dist`). Só clicar em **Deploy**.

O arquivo `vercel.json` já contém o rewrite necessário para as rotas do React Router funcionarem (`/servicos`, `/sobre`, `/contato`).

Alternativa via CLI:

```bash
npm i -g vercel
vercel
```

## Estrutura

- `src/pages/` — Home, Servicos, Sobre, Contato
- `src/components/` — Header, Footer, WhatsAppFab
- `src/lib/contact.js` — **telefone, e-mail e endereço centralizados** (edite aqui)
- `src/lib/useReveal.js` — animação de scroll-reveal
- `src/index.css` — tokens de cor, tipografia e estilos globais

## Pendências antes de publicar

- Trocar o CNPJ placeholder no `Footer.jsx`
- Revisar os números da seção "Por que a Inorte" (`src/pages/Home.jsx`)
- Adicionar favicon (ex.: `public/favicon.svg` + link no `index.html`)

## Área de clientes (em construção)

Botão **Entrar** no cabeçalho → `/entrar`. Não há cadastro aberto: a Inorte cria cada acesso já ligado às empresas do cliente, com senha provisória que precisa ser trocada no primeiro login.

| Rota | Quem | O quê |
|---|---|---|
| `/app` | cliente e admin | Simulador com as empresas do acesso + "Solicitar relatório" |
| `/app/relatorios` | cliente | Pedidos e situação (em análise, aprovado, recusado) |
| `/app/senha` | todos | Trocar senha (obrigatória com senha provisória) |
| `/admin` | admin | Fila de pedidos: aprovar (com observação) ou recusar (com motivo) |
| `/admin/clientes` | admin | Criar acesso, vincular empresas, nova senha, desativar |
| `/r/:token` | qualquer pessoa | Relatório aprovado aberto pelo link; some se o admin desativar |

### Como está montado

- **API** em `server/` (Node + Fastify + PostgreSQL). O site chama `/api/...` (`src/lib/api.js`); em desenvolvimento o Vite repassa `/api` para `127.0.0.1:3001`.
- **Banco**: `db/schema.sql`. **Implantação na VPS**: `deploy/VPS.md` (Nginx, serviço, backup, checklist).
- O cálculo dos relatórios roda também no servidor, com o mesmo arquivo `src/lib/cbs.js`.

### Segurança já implementada

- Senhas com argon2id; senha provisória com troca obrigatória no 1º acesso (exigida pelo servidor, não só pela tela).
- Sessão em cookie `httpOnly` (`__Host-` e `Secure` em produção), expira por tempo e por inatividade; o banco guarda só o hash do token.
- Proteção contra requisições de outros sites (cabeçalho próprio + checagem de origem + SameSite).
- Limite de tentativas por IP (API e Nginx) e bloqueio da conta por 15 min após 5 senhas erradas.
- Permissões checadas no servidor em cada rota; cliente só vê as empresas e relatórios dele.
- Validação estrita de tudo que chega (campos extras são recusados); consultas SQL parametrizadas.
- Links compartilhados com código aleatório de 256 bits, validade (90 dias por padrão) e desativação.
- Trilha de auditoria (login, acessos criados, aprovações, links desativados).
- Cabeçalhos de segurança (CSP, HSTS, anti-iframe) no Nginx; banco e API sem acesso externo.

### Rodar localmente (quando houver um PostgreSQL)

```bash
cd server && cp .env.example .env   # NODE_ENV=development, APP_ORIGIN=http://localhost:5173
npm install && npm run migrar && npm run carregar-empresas && npm run criar-admin
npm run dev                          # API em 127.0.0.1:3001
# em outro terminal, na raiz: npm run dev
```

PDF: por enquanto, "Baixar PDF" usa a impressão do navegador ("Salvar como PDF"), com estilo próprio para A4.
