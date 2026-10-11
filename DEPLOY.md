# TablePay Production Deployment Guide

This guide details the complete production deployment procedure for **TablePay** — a zero-payment, QR-code based dine-in restaurant order management platform.

---

## Architecture Overview

```
                      +-----------------------------+
                      |       Customer / Staff      |
                      |   Browsers / Mobile PWA     |
                      +--------------+--------------+
                                     |
               HTTPS (DNS: yourdomain.com, api.yourdomain.com)
                                     |
         +---------------------------+---------------------------+
         |                                                       |
         v                                                       v
+------------------+                                   +-------------------+
|   Vercel (Web)   |                                   |  Render / Railway |
|  apps/web (Next) |                                   |  apps/api (Node)  |
+------------------+                                   +---------+---------+
                                                                 |
                                       +-------------------------+-------------------------+
                                       |                                                   |
                                       v                                                   v
                           +-----------------------+                           +-----------------------+
                           |     Neon / Supabase   |                           |    Upstash (Redis)    |
                           |   PostgreSQL Database |                           | Socket.IO & Sessions  |
                           +-----------------------+                           +-----------------------+
```

---

## 1. Production Environment Variables

### Important Architectural Rule
> **NO PAYMENT GATEWAYS OR PAYMENT VARIABLES**
> TablePay does NOT process payments or handle card/UPI transactions. All billing and settlement are conducted outside the system directly by restaurant staff. Do NOT include Razorpay, Stripe, Paytm, or UPI keys.

### API Environment Variables (`apps/api`)

| Variable | Description | Example / Required Format |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment | `production` |
| `PORT` | Listening port for Express | `4000` (or injected by PaaS) |
| `DATABASE_URL` | PostgreSQL direct connection string | `postgresql://user:pass@host/tablepay?sslmode=require` |
| `REDIS_URL` | Redis connection URL with TLS | `rediss://default:token@host.upstash.io:6379` |
| `JWT_ACCESS_SECRET` | Secret key for 15-minute access tokens (min 32 chars) | Generate via `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET`| Secret key for 7-day refresh tokens (min 32 chars) | Generate via `openssl rand -hex 32` |
| `WEB_URL` | Fully-qualified URL of frontend (enforces CORS & cookies)| `https://order.yourrestaurant.com` |
| `SENTRY_DSN` | Sentry DSN for API error tracking | `https://xxxx@o0.ingest.sentry.io/0` |
| `LOG_LEVEL` | Pino logging level | `info` |
| `SESSION_AUTO_CLOSE_HOURS` | Hours before an abandoned table session auto-closes | `6` |

### Web Environment Variables (`apps/web`)

| Variable | Description | Example / Required Format |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Public base URL of the API server | `https://api.yourrestaurant.com` |
| `NEXT_PUBLIC_WS_URL` | Base URL for realtime Socket.IO connections | `https://api.yourrestaurant.com` |
| `NEXT_PUBLIC_SENTRY_DSN` | Public Sentry DSN for frontend telemetry | `https://xxxx@o0.ingest.sentry.io/0` |

---

## 2. Managed Database Setup

### Option A: Neon Postgres (Recommended for Serverless)
1. Sign in to [Neon.tech](https://neon.tech) and click **Create Project**.
2. Name the project `tablepay-prod` and select the region closest to your API deployment (e.g. `us-east-1` or `ap-south-1`).
3. Neon provides two connection strings in the dashboard:
   - **Direct Connection** (pooled = false): Used for running Prisma migrations (`npx prisma migrate deploy`).
     ```
     postgresql://user:password@ep-cool-fog-123456.us-east-1.aws.neon.tech/tablepay?sslmode=require
     ```
   - **Pooled Connection** (PgBouncer): Used as the primary runtime `DATABASE_URL` for high-concurrency connections.
     ```
     postgresql://user:password@ep-cool-fog-123456-pooler.us-east-1.aws.neon.tech/tablepay?sslmode=require&pgbouncer=true
     ```

### Option B: Supabase Postgres
1. Sign in to [Supabase](https://supabase.com) and click **New Project**.
2. Select your organization, set a secure database password, and choose your hosting region.
3. In **Project Settings** > **Database**:
   - Connection Pooling Mode: **Session** (Port 5432) or **Transaction** (Port 6543).
   - Copy the URI with SSL enabled:
     ```
     postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true
     ```

---

## 3. Managed Redis Setup (Upstash)

TablePay utilizes Redis for:
1. Multi-instance Socket.IO clustering via `@socket.io/redis-adapter`
2. Rate limiting state storage (per-IP and per-table limits)

### Provisioning on Upstash:
1. Sign in to [Upstash Console](https://console.upstash.com).
2. Click **Create Database**.
3. Settings:
   - **Name**: `tablepay-redis-prod`
   - **Region**: Match your API region (e.g. AWS us-east-1)
   - **TLS**: Enabled (Enforce SSL)
   - **Eviction**: `volatile-lru` or `noeviction`
4. Copy the `rediss://` connection string:
   ```
   rediss://default:YOUR_UPSTASH_TOKEN@your-db.upstash.io:6379
   ```
5. Set `REDIS_URL` in your API environment. Note the double `s` in `rediss://` for TLS.

---

## 4. API Deployment

### Option A: Render (Web Service)

1. Sign in to [Render](https://render.com) and click **New +** > **Web Service**.
2. Connect your GitHub repository.
3. Configure Service:
   - **Name**: `tablepay-api`
   - **Region**: Select region matching your database
   - **Branch**: `main`
   - **Root Directory**: `apps/api`
   - **Runtime**: `Docker`
   - **Instance Type**: Starter or Standard (512 MB+ RAM recommended)
4. Environment Variables:
   - Paste all variables from Section 1 (`DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `WEB_URL`, `SENTRY_DSN`, `NODE_ENV=production`).
5. Health Checks & Release Command:
   - **Health Check Path**: `/health`
   - **Pre-Deploy / Release Command** (under Advanced):
     ```bash
     npx prisma migrate deploy
     ```
     *(Note: The built-in Dockerfile entrypoint also automatically executes `npx prisma migrate deploy` upon startup).*
6. Click **Create Web Service**.

### Option B: Railway (Dockerfile)

1. Sign in to [Railway](https://railway.app) and create a **New Project**.
2. Select **Deploy from GitHub repo** and pick the repository.
3. Click the service box and go to **Settings**:
   - **Root Directory**: `apps/api`
   - **Builder**: `Dockerfile` (Railway will automatically detect `apps/api/Dockerfile`)
4. In **Variables**, add all production environment variables.
5. In **Deploy** settings:
   - **Healthcheck Path**: `/health`
   - **Restart Policy**: `On failure` (max 5 retries)
6. Railway automatically provisions an internal and external HTTPS domain (`https://tablepay-api.up.railway.app`).

---

## 5. Web Frontend Deployment (Vercel)

1. Sign in to [Vercel](https://vercel.com) and click **Add New...** > **Project**.
2. Import the Git repository.
3. Configure Project:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: Click edit and select `apps/web`
4. Build and Output Settings:
   - **Build Command**: `next build`
   - **Output Directory**: `.next`
   - **Install Command**: `npm install --legacy-peer-deps`
5. Environment Variables:
   - `NEXT_PUBLIC_API_URL`: `https://api.yourrestaurant.com`
   - `NEXT_PUBLIC_WS_URL`: `https://api.yourrestaurant.com`
   - `NEXT_PUBLIC_SENTRY_DSN`: `https://xxxx@o0.ingest.sentry.io/0`
6. Click **Deploy**.

---

## 6. Custom Domains & HTTPS Configuration

### 1. DNS Records Setup
Assuming your domain is `directdish.com`:

| Host / Subdomain | Type | Target / Value | Purpose |
| :--- | :--- | :--- | :--- |
| `order` (or `@`) | `CNAME` | `cname.vercel-dns.com` | Customer & Staff Web App |
| `api` | `CNAME` | `tablepay-api.onrender.com` (or Railway domain) | Express API & WebSockets |

### 2. HTTPS & TLS Termination
- **Vercel** and **Render / Railway** manage automatic SSL certificates via Let's Encrypt with HTTP-01 / ALPN challenges.
- Ensure **Cloudflare** (if used as DNS proxy) is set to **Full (Strict)** SSL mode to prevent redirect loops.
- `apps/api/src/app.ts` includes `app.set('trust proxy', 1)` and automatic 301 redirection to HTTPS for all incoming non-secure requests.

### 3. Updating CORS & Cookie Domain
Once custom domains are live, update your API `WEB_URL` environment variable:
```env
WEB_URL=https://order.directdish.com
```
This ensures:
1. CORS blocks any requests originating outside `https://order.directdish.com`.
2. Refresh token cookies are set with `SameSite=Strict`, `HttpOnly=true`, and `Secure=true`.

---

## 7. Health & Readiness Verification

### Liveness Probe (`GET /health`)
Used by container orchestrators (Render, Railway, Kubernetes) to monitor process responsiveness:
```bash
curl -i https://api.yourrestaurant.com/health
```
Expected Response (HTTP 200):
```json
{
  "status": "ok",
  "time": "2026-10-06T00:50:00.000Z"
}
```

### Readiness Probe (`GET /ready`)
Used to verify upstream connectivity to PostgreSQL and Redis:
```bash
curl -i https://api.yourrestaurant.com/ready
```
Expected Response (HTTP 200):
```json
{
  "status": "ready",
  "time": "2026-10-06T00:50:00.000Z",
  "checks": {
    "database": { "status": "healthy" },
    "redis": { "status": "healthy" }
  }
}
```
*If either PostgreSQL or Redis fails, `/ready` returns HTTP 503 with the specific error.*

---

## 8. Database Backup & Disaster Recovery

### Automated Daily Backup Strategy

#### 1. Neon / Supabase Built-in PITR
- Neon and Supabase both maintain continuous WAL archiving with 7-to-30 day Point-in-Time Recovery (PITR).
- In the Neon dashboard: Navigate to **Branches** > **Restore to point in time** to recover from an accidental deletion within seconds.

#### 2. Offsite Physical / Logical Dump Script
To maintain cold offsite backups independent of your database provider, execute the automated backup script daily via cron or CI.

Create `scripts/backup-db.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/backups/tablepay"
BACKUP_FILE="${BACKUP_DIR}/tablepay_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting TablePay PostgreSQL backup..."

# pg_dump in custom directory format (-Fc) with compression
pg_dump "${DATABASE_URL}" \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --file="${BACKUP_FILE}"

echo "[$(date)] Backup completed: ${BACKUP_FILE} ($(du -h "${BACKUP_FILE}" | cut -f1))"

# Encrypt backup with OpenSSL (optional, recommended for cold storage)
# openssl enc -aes-256-cbc -salt -in "${BACKUP_FILE}" -out "${BACKUP_FILE}.enc" -pass file:/secrets/backup.key

# Sync to S3 / Cloudflare R2 / GCS
# aws s3 cp "${BACKUP_FILE}" "s3://tablepay-backups/daily/${TIMESTAMP}.dump" --endpoint-url https://...

# Retention: Remove local backups older than 7 days
find "${BACKUP_DIR}" -name "*.dump" -type f -mtime +7 -delete

echo "[$(date)] Daily backup cycle finished."
```

---

## 9. Documented Restoration Procedure

In the event of database corruption, accidental table drop, or multi-region failover, follow this step-by-step restoration procedure:

### Step 1: Pre-Restoration Safety Check
1. Spin up or point to an empty target database instance (e.g. `tablepay_recovery`).
2. Verify the integrity of the backup file before restoring:
   ```bash
   pg_restore --list /backups/tablepay/tablepay_20261006_000000.dump | head -n 30
   ```

### Step 2: Restore Schema and Data
Restore the dump file using `pg_restore`:
```bash
pg_restore \
  --dbname="${TARGET_DATABASE_URL}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --verbose \
  /backups/tablepay/tablepay_20261006_000000.dump
```

*Flags explained:*
- `--clean`: Drops database objects before recreating them.
- `--if-exists`: Avoids errors on non-existent objects when dropping.
- `--no-owner`: Skips setting ownership to match the original dump user.
- `--no-privileges`: Prevents permission conflicts with target database roles.

### Step 3: Synchronize Prisma Migrations
Verify migration consistency:
```bash
npx prisma migrate status
```
If new migrations were added between the backup timestamp and recovery:
```bash
npx prisma migrate deploy
```

### Step 4: Verification and Smoke Testing
1. Query the readiness probe:
   ```bash
   curl https://api.yourrestaurant.com/ready
   ```
2. Run database sanity queries:
   ```sql
   SELECT count(*) FROM "Restaurant";
   SELECT count(*) FROM "Table";
   SELECT count(*) FROM "Order";
   SELECT count(*) FROM "TableSession" WHERE status = 'OPEN';
   ```
3. Verify tenant isolation and test ordering flow on a staging restaurant.

---

## 10. Release Checklist

- [ ] All payment references and unused payment variables removed.
- [ ] Direct database URL and pooled database URL configured.
- [ ] Upstash Redis provisioned with TLS (`rediss://`).
- [ ] JWT secrets generated using secure random bytes (`openssl rand -hex 32`).
- [ ] `WEB_URL` set to production frontend domain.
- [ ] `app.set('trust proxy', 1)` enabled for load balancers.
- [ ] Container runs as non-root user `nodejs` (`uid=1001`).
- [ ] Automated migration `npx prisma migrate deploy` runs on release.
- [ ] `/health` returns 200 OK.
- [ ] `/ready` verifies both PostgreSQL and Redis connectivity.
- [ ] Automated backup schedule configured and tested.
