#!/bin/bash
# ==============================================================================
# Battery Workshop - VPS Automated Backup Script
# ==============================================================================
# 1. This script must be run on the VPS / Server hosting the Docker containers.
# 2. It dumps the PostgreSQL database, zips it, and keeps local copies (last 30 days)
# 3. (Optional) Syncs the backup to an external location (e.g. AWS S3 via AWS CLI)
#
# Create cron job via: `crontab -e`
# Add this line to run daily at 2:00 AM:
# 0 2 * * * /path/to/battery/scripts/backup.sh >> /var/log/battery_backup.log 2>&1
# ==============================================================================

# Variables
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/opt/battery_backups"
DB_CONTAINER="battery_db_1" # Change this if your DB container name is different
DB_USER="battery"           # Matches POSTGRES_USER in .env.production
DB_NAME="battery_workshop"  # Matches POSTGRES_DB in .env.production
AWS_S3_BUCKET="s3://my-external-backup-bucket/battery" # Optional: For external backups

# 1. Ensure backup directory exists
mkdir -p "$BACKUP_DIR"

# 2. Perform the database dump
BACKUP_FILE="$BACKUP_DIR/db_backup_$TIMESTAMP.sql.gz"

echo "[$(date)] Starting backup: $BACKUP_FILE"

# Assuming docker-compose is used, run pg_dump inside the DB container
docker exec -t $DB_CONTAINER pg_dump -U $DB_USER $DB_NAME | gzip > "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "[$(date)] Backup successful."
else
    echo "[$(date)] ERROR: Backup failed!" >&2
    exit 1
fi

# 3. Cleanup old local backups (keep last 30 days)
echo "[$(date)] Cleaning local backups older than 30 days..."
find "$BACKUP_DIR" -type f -name "*.sql.gz" -mtime +30 -exec rm {} \;

# 4. Sync to External Storage (AWS S3) - Uncomment if AWS CLI is configured
# echo "[$(date)] Syncing to external storage..."
# aws s3 cp "$BACKUP_FILE" "$AWS_S3_BUCKET/"

echo "[$(date)] Backup process completed."
