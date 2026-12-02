# Implantação na VPS (Hostinger KVM 2, Ubuntu)

Tudo fica na mesma máquina: **Nginx** (site + HTTPS) → **API Node** (só em 127.0.0.1:3001) → **PostgreSQL** (só local). Nada além das portas 22, 80 e 443 fica aberto para a internet.

> Os comandos abaixo são executados por quem administra a VPS. Senhas e chaves são suas: não as cole em conversas nem em arquivos do Git.

## 1. Proteger o servidor (primeiro dia)

```bash
apt update && apt upgrade -y
apt install -y ufw fail2ban unattended-upgrades nginx postgresql certbot python3-certbot-nginx

# Atualizações de segurança automáticas
dpkg-reconfigure -plow unattended-upgrades

# Firewall: só SSH, HTTP e HTTPS
ufw default deny incoming
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

**SSH só com chave** (depois de confirmar que você entra com a sua chave): em `/etc/ssh/sshd_config`, defina `PasswordAuthentication no` e `PermitRootLogin prohibit-password`, depois `systemctl restart ssh`. O `fail2ban` já bloqueia quem erra a senha várias vezes.

## 2. Node.js e usuário do sistema

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
useradd --system --create-home --shell /usr/sbin/nologin inorte
mkdir -p /opt/inorte /var/www/inorte
```

## 3. Banco de dados

O PostgreSQL do Ubuntu já escuta só em `localhost`. Confira em `/etc/postgresql/*/main/postgresql.conf`: `listen_addresses = 'localhost'`.

Dois usuários: o **dono** (cria tabelas, usado só pelos scripts) e o **da aplicação** (só lê e grava dados; não consegue apagar tabelas).

```bash
sudo -u postgres psql
```
```sql
CREATE ROLE inorte_dono LOGIN PASSWORD 'senha-forte-1';
CREATE ROLE inorte_app  LOGIN PASSWORD 'senha-forte-2';
CREATE DATABASE inorte OWNER inorte_dono;
\c inorte
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO inorte_app;
ALTER DEFAULT PRIVILEGES FOR ROLE inorte_dono IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO inorte_app;
ALTER DEFAULT PRIVILEGES FOR ROLE inorte_dono IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO inorte_app;
\q
```
Gere senhas fortes com `openssl rand -base64 24`.

## 4. Código e configuração

```bash
cd /opt/inorte
git clone <repositório> .            # ou envie os arquivos por SFTP
cd server && npm ci --omit=dev
cp .env.example .env && nano .env    # preencha APP_ORIGIN, DATABASE_URL (inorte_app) e DATABASE_URL_ADMIN (inorte_dono)
chmod 600 .env && chown inorte:inorte .env
```

Criar as tabelas, carregar as empresas e o primeiro administrador:

```bash
npm run migrar
npm run carregar-empresas
npm run criar-admin       # mostra a senha provisória uma única vez
```

Site:

```bash
cd /opt/inorte && npm ci && npm run build && cp -r dist/* /var/www/inorte/dist/
```

## 5. Serviço e Nginx

```bash
cp /opt/inorte/deploy/inorte-api.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now inorte-api
systemctl status inorte-api          # deve estar "active (running)"

cp /opt/inorte/deploy/nginx.conf /etc/nginx/sites-available/inorte
ln -s /etc/nginx/sites-available/inorte /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
certbot --nginx -d inorte.com.br -d www.inorte.com.br
nginx -t && systemctl reload nginx
```

Conferir: `curl https://www.inorte.com.br/api/saude` deve responder `{"ok":true}`.

## 6. Rotinas

```bash
# Como root: backup diário às 3h15 e limpeza de sessões vencidas às 4h
chmod +x /opt/inorte/deploy/backup.sh
crontab -u postgres -e     # 15 3 * * * /opt/inorte/deploy/backup.sh
crontab -u inorte -e       # 0 4 * * * cd /opt/inorte/server && npm run limpar-sessoes
```

**Cópia fora da VPS é obrigatória**: um backup que só existe na própria VPS se perde junto com ela. Configure o `rclone` com uma conta de armazenamento da Inorte e descomente a última linha de `backup.sh`. Teste a restauração pelo menos uma vez: `gunzip -c arquivo.sql.gz | psql inorte_teste`.

## 7. Atualizar uma versão

```bash
cd /opt/inorte && git pull
cd server && npm ci --omit=dev && systemctl restart inorte-api
cd .. && npm ci && npm run build && rsync -a --delete dist/ /var/www/inorte/dist/
```

## Checklist antes de abrir para clientes

- [ ] SSH só com chave, `fail2ban` ativo, `ufw status` mostra só 22/80/443
- [ ] `https://` funcionando e `http://` redirecionando
- [ ] `.env` com permissão 600 e fora do Git
- [ ] Banco só em localhost (`ss -tlnp | grep 5432` mostra 127.0.0.1)
- [ ] Backup diário rodando **e** cópia externa testada
- [ ] Senha provisória do administrador trocada no primeiro acesso
- [ ] Página antiga `/simulador` (sem login) retirada do ar ou com dados fictícios
- [ ] Aviso de privacidade (LGPD) publicado
