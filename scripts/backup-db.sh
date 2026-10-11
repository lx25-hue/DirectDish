#!/usr/bin/env bash
# ==============================================================================
# TablePay Automated Database Backup Script
# Creates a compressed, custom-format PostgreSQL dump and manages retention.
# ==============================================================================

set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Error: DATABASE_URL environment variable is required."
  exit 1
fi

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="${BACKUP_DIR:-/backups/tablepay}"
BACKUP_FILE="${BACKUP_DIR}/tablepay_${TIMESTAMP}.dump"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting TablePay PostgreSQL backup..."

pg_dump "${DATABASE_URL}" \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --file="${BACKUP_FILE}"

echo "[$(date)] Backup successfully generated at: ${BACKUP_FILE}"

# If S3 / R2 bucket is configured, upload copy offsite
if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  echo "[$(date)] Uploading backup to S3 bucket: ${BACKUP_S3_BUCKET}..."
  aws s3 cp "${BACKUP_FILE}" "s3://${BACKUP_S3_BUCKET}/daily/tablepay_${TIMESTAMP}.dump"
  echo "[$(date)] Offsite sync complete."
fi

# Clean up local backups older than RETENTION_DAYS
echo "[$(date)] Enforcing ${RETENTION_DAYS}-day retention policy..."
find "${BACKUP_DIR}" -name "tablepay_*.dump" -type f -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date)] Backup cycle complete."
