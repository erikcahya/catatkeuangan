#!/bin/sh
# Cadangan database harian. Dijalankan dari cron (lihat DEPLOY.md):
#   0 2 * * * /opt/catatkeuangan/deploy/backup.sh >> /var/log/catatkeuangan-backup.log 2>&1
# Hasil: file .dump (format kustom pg_dump), dipulihkan dengan pg_restore. Harian dihapus setelah 14 hari;
# satu cadangan tiap bulan (bulanan-YYYY-MM.dump) disimpan 2 tahun.
set -eu
cd "$(dirname "$0")/.."
DEST="${BACKUP_DIR:-/var/backups/catatkeuangan}"
mkdir -p "$DEST"
chmod 700 "$DEST"   # isinya data keuangan: hanya pemilik yang boleh membaca
FILE="$DEST/catatkeuangan-$(date +%F-%H%M).dump"
umask 077
if ! docker compose exec -T db pg_dump -U catatkeuangan -Fc catatkeuangan > "$FILE"; then
  rm -f "$FILE"; echo "GAGAL: pg_dump"; exit 1
fi
[ -s "$FILE" ] || { rm -f "$FILE"; echo "GAGAL: file cadangan kosong"; exit 1; }
# Cadangan bulanan: salinan pertama tiap bulan (kondisi data di awal bulan itu) disimpan 2 tahun.
MONTHLY="$DEST/bulanan-$(date +%Y-%m).dump"
[ -e "$MONTHLY" ] || cp "$FILE" "$MONTHLY"
find "$DEST" -name 'catatkeuangan-*.dump' -mtime +14 -delete
find "$DEST" -name 'bulanan-*.dump' -mtime +730 -delete
echo "OK $(date -Is) $FILE ($(du -h "$FILE" | cut -f1))"
