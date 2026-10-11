# TablePay

> Full-stack restaurant table ordering and real-time Kitchen Display System (KDS) monorepo. Billing & payment settlement is handled outside the system.

---

## 🏗 Tech Stack & Architecture

| Part | Choice | Rationale |
| :--- | :--- | :--- |
| **Language** | **TypeScript Everywhere** | End-to-end type safety, fewer runtime bugs |
| **Backend** | **Node.js + Express + Prisma** | Lightweight, modular, fast to build & scale |
| **Database** | **PostgreSQL 16** | Strong ACID consistency for order tracking and session management |
| **Real-time** | **Socket.IO (with polling fallback)** | Resilient order dispatch on unstable networks |
| **Frontend** | **Next.js (App Router, PWA)** | Single app for customers, dashboard, and kitchen |
| **Local Dev** | **Docker (PostgreSQL & Redis)** | Identical local containers across all dev machines |
| **Hosting** | **Render/Railway + Supabase/Neon + Vercel** | Low-cost/free tier pilot deployment |

---

## 📁 Monorepo Layout

```
tablepay/
├── apps/
│   ├── api/                    # Backend API (Node.js + Express + TypeScript)
│   │   ├── src/
│   │   │   ├── config/         # Environment validation with Zod (env.ts)
│   │   │   ├── middleware/     # Global error handling, logging, auth
│   │   │   ├── modules/        # Domain modules (health check, orders, tables)
│   │   │   │   └── health/     # GET /health endpoint
│   │   │   ├── utils/          # Standard response formatters, logger
│   │   │   ├── app.ts          # Express app configuration
│   │   │   └── index.ts        # Server entrypoint with graceful shutdown
│   │   ├── .eslintrc.json      # ESLint configuration
│   │   ├── .prettierrc         # Prettier formatting rules
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/                    # Frontend (Next.js 14 App Router + Tailwind CSS)
│       ├── app/
│       │   ├── globals.css     # Tailwind styles
│       │   ├── layout.tsx      # Root HTML shell & metadata
│       │   └── page.tsx        # Customer menu, KDS queue, Admin telemetry & Health monitor
│       ├── postcss.config.mjs
│       ├── tailwind.config.ts
│       ├── package.json
│       └── tsconfig.json
│
├── docker-compose.yml          # PostgreSQL 16 & Redis 7 with persistent volumes
├── .env.example                # Shared environment variable blueprint
├── .gitignore                  # Git ignore rules for monorepo
├── package.json                # Root workspace configuration
└── README.md                   # Setup guide and commands
```

---

## 🚀 Quickstart: Exact Commands to Start Everything

### 1. Prerequisites
- **Node.js** (v18.0.0 or higher recommended, e.g. v20+ / v24+)
- **npm** or **pnpm**
- **Docker & Docker Compose** (for local PostgreSQL & Redis)

---

### 2. Configure Environment Variables
Copy `.env.example` into `.env` at the root of `tablepay`:

```bash
# On Linux / macOS / Git Bash:
cp .env.example .env

# On Windows PowerShell:
Copy-Item .env.example .env
```

The default values inside `.env` are pre-configured for local Docker development:
- **Postgres**: `localhost:5432` (`tablepay` / `tablepay_secret`)
- **Redis**: `localhost:6379`
- **API Port**: `4000`
- **Web Port**: `3000`

---

### 3. Start PostgreSQL and Redis (Docker)
Run the local database and cache services in the background:

```bash
docker compose up -d
```

To verify the containers are running and healthy:
```bash
docker compose ps
```

---

### 4. Install Dependencies
Install dependencies across the monorepo from the root:

```bash
npm install
```

*(Note: On Windows PowerShell if script execution policy is restricted, invoke via `npm.cmd install`)*

---

### 5. Start the Backend API (`apps/api`)

Open a terminal and run:

```bash
# Option A: From root using workspace
npm run dev:api

# Option B: Directly from apps/api directory
cd apps/api
npm run dev
```

The API will start with `tsx watch` (auto-reloading on changes) at:
**`http://localhost:4000`**

#### Health Check Verification
In your browser or terminal, query the health endpoint:

```bash
curl http://localhost:4000/health
```

Expected JSON response:
```json
{
  "status": "ok",
  "time": "2026-10-04T09:05:00.000Z"
}
```

> **Zod Validation Safeguard:**
> If any required variable (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, etc.) is missing, the API will immediately log the specific missing keys and terminate safely on startup.

---

### 6. Start the Frontend Web App (`apps/web`)

Open a second terminal and run:

```bash
# Option A: From root using workspace
npm run dev:web

# Option B: Directly from apps/web directory
cd apps/web
npm run dev
```

The Next.js App Router application will start at:
**`http://localhost:3000`**

Visit `http://localhost:3000` to interact with:
- **Customer Ordering Tab**: Interactive digital table menu with live order placement.
- **Kitchen Display (KDS) Tab**: Live order ticket monitor with ticket status progression.
- **Restaurant Manager Tab**: Occupancy and sales telemetry.
- **Live API Health Diagnostic**: Real-time ping to the Express API.

---

## 🛠 Available Scripts

| Command | Location | Description |
| :--- | :--- | :--- |
| `npm run dev:api` | Root | Starts the Express API with `tsx watch` hot reloading |
| `npm run dev:web` | Root | Starts Next.js development server at port 3000 |
| `npm run build` | Root | Builds all workspace packages (`apps/api` & `apps/web`) |
| `npm run lint` | Root | Lints all packages with ESLint |
| `npm run docker:up` | Root | Boots PostgreSQL 16 and Redis 7 in detached mode |
| `npm run docker:down` | Root | Stops and cleans up local Docker containers |
| `npm run docker:logs` | Root | Streams live logs from PostgreSQL & Redis containers |

---

## 🔐 Environment Variables Reference

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Port for the Express API | `4000` |
| `NODE_ENV` | Environment mode | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://tablepay:tablepay_secret@localhost:5432/tablepay?schema=public` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `CORS_ORIGIN` | Allowed CORS frontend origin | `http://localhost:3000` |
| `JWT_SECRET` | Secret key for auth tokens | `tablepay-super-secret-jwt-key-change-in-production` |
| `NEXT_PUBLIC_API_URL` | Backend URL for web client | `http://localhost:4000` |
