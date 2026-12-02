#!/usr/bin/env bash
# Backup diário do banco. Agendar no cron do usuário postgres:
#   15 3 * * * /opt/inorte/deploy/backup.sh
# Guarda 14 dias na VPS. IMPORTANTE: copie também para fora da VPS
# (ex.: rclone para Google Drive/OneDrive da Inorte) — veja deploy/VPS.md.
set -euo pipefail

DESTINO=/var/backups/inorte
mkdir -p "$DESTINO"
chmod 700 "$DESTINO"

ARQ="$DESTINO/inorte-$(date +%F).sql.gz"
pg_dump --no-owner --format=plain inorte | gzip -9 > "$ARQ"
chmod 600 "$ARQ"

# Apaga cópias com mais de 14 dias
find "$DESTINO" -name 'inorte-*.sql.gz' -mtime +14 -delete

# Cópia externa (descomente depois de configurar o rclone):
# rclone copy "$ARQ" inorte-backup:banco/ --quiet
