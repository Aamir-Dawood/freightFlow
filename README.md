# FreightFlow — Multi-Tenant Logistics, Inventory & UAE VAT ERP

A modular full-stack ERP platform built for **UAE logistics and trading SMEs** to manage multi-warehouse inventory across Emirates, track shipments, validate bulk CSV catalog imports with **SHA-256 checksums**, maintain an immutable stock ledger, and issue **5% UAE VAT** tax invoices.

---

## Live Demo & API Docs

- **Live Web App (Vercel):** https://freightflow-jhjx0nzng-aamir-dawoods-projects.vercel.app *(replace with your main Vercel domain if shortened)*
- **API Health Check (Render):** https://freightflow-2yqa.onrender.com/api/health
- **Interactive Swagger / OpenAPI Docs:** https://freightflow-2yqa.onrender.com/api/docs
- **GitHub Repository:** https://github.com/Aamir-Dawood/freightFlow

> **Recruiter Demo Access:** Click **"Try Recruiter Demo Account"** on the login page (or sign in with `admin@freightflow.ae` / `Demo@1234`).
> *Note: Free-tier Render instances sleep after 15 minutes of inactivity — the first request may take ~30–60 seconds to wake up.*

---

## Architecture

```mermaid
flowchart LR
  Web["React 18 + TypeScript + Vite<br/>(Vercel)"] -->|REST + JWT| API["Node.js + Express + TS<br/>(Render)"]
  API --> Prisma["Prisma ORM<br/>(Atomic Transactions)"]
  Prisma --> PG[("PostgreSQL<br/>(Supabase)")]
  API -.->|"v2 Planned"| Redis[("Redis + BullMQ<br/>Async Queues & Cache")]
  API -.->|"v2 Planned"| S3["AWS S3<br/>PDF Invoice Archive"]
```

## Key Features (v1 Live)

- **Auth & RBAC:** JWT authentication with `ADMIN`, `WAREHOUSE_MANAGER`, `ACCOUNTANT`, and `STAFF` roles, plus a **1-click Recruiter Demo Login**.
- **Operations Dashboard:** Real-time KPI cards (SKUs, low-stock alerts, active shipments, AED revenue & VAT collected) with interactive **Recharts** analytics (*Shipments by Status* and *Revenue by Emirate*).
- **Multi-Warehouse Inventory:** Track SKUs separately across UAE hubs (`DXB-JAFZA`, `DXB-ALQUOZ`, `SHJ-SAIF`), create new products/warehouses, and perform **transactional stock adjustments** with negative-stock protection.
- **Immutable Stock Movement Ledger:** Filterable append-only audit trail (`/movements`) recording every `INBOUND`, `OUTBOUND`, and `ADJUSTMENT` with user, timestamp, source reference, and running `balanceAfter`.
- **Bulk CSV Import & Integrity Validator:** Upload or paste product CSVs (`/import`) to run a dry-run validation featuring a **SHA-256 payload checksum**, Zod schema validation, in-file duplicate detection, and existing-SKU checks before committing inside a single PostgreSQL transaction (with an `AuditLog` entry).
- **Orders & UAE VAT Invoicing:** Multi-line B2B order creation atomically deducts warehouse stock, writes ledger rows, tracks carrier statuses (`PENDING → PACKED → DISPATCHED → IN_TRANSIT → DELIVERED`), and issues a **printable 5% UAE VAT Tax Invoice** with 15-digit TRN fields.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, Recharts, Lucide Icons
- **Backend:** Node.js, TypeScript, Express, Prisma ORM, Zod, JWT + bcrypt, Helmet, Swagger/OpenAPI
- **Database:** PostgreSQL (Supabase in production; Docker Compose Postgres 16 locally)
- **DevOps & CI:** Vercel (Frontend + SPA rewrites), Render (API), GitHub Actions (API & Web typecheck + build), Docker Compose

## Project Structure

```text
freightflow/
├── apps/
│   ├── api/                 # Modular monolith REST API
│   │   ├── prisma/          # Multi-tenant ERP schema & UAE seed data
│   │   └── src/
│   │       ├── config/      # Env validation, Prisma singleton, Swagger
│   │       ├── middleware/  # JWT auth, RBAC, Zod validator, error handler
│   │       └── modules/     # auth, dashboard, warehouses, inventory, orders, invoices
│   └── web/                 # React + TS dashboard
│       ├── vercel.json      # SPA client-side routing rewrite
│       └── src/
│           ├── components/  # Layout, reusable Modal
│           ├── lib/         # API client wrapper
│           ├── pages/       # Dashboard, Inventory, Ledger, CSV Import, Warehouses, Orders, Invoices
│           └── types/
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## Quick Start (Local Development)

```bash
# 1. Install dependencies from monorepo root
npm install

# 2. Configure API environment
cp apps/api/.env.example apps/api/.env
# Edit DATABASE_URL in apps/api/.env (Docker Postgres or Supabase/Neon)

# 3. Generate Prisma client, push schema & seed UAE demo data
npm run db:generate
npm run db:push
npm run db:seed

# 4. Run API & Web in separate terminals
npm run dev:api   # http://localhost:4000 (Docs: /api/docs)
npm run dev:web   # http://localhost:5173
```

## Key Engineering Highlights

- **Zero Overselling:** Order creation and stock adjustments run inside `prisma.$transaction(...)` so stock validation, balance updates, ledger entries, and VAT invoice creation succeed or roll back atomically.
- **Data Integrity First:** CSV bulk imports re-validate server-side on commit (never trusting the client preview) and record a SHA-256 fingerprint in `audit_logs`.
- **Multi-Tenant Ready:** Every table is scoped by `organizationId` so extending to full self-serve SaaS requires no schema rewrite.

## Roadmap

- **v1.5:** Automated integration tests (`Jest` + `Supertest`) in GitHub Actions CI, Audit Log UI viewer, server-side PDF invoice download (`pdfkit`).
- **v2:** Redis caching, BullMQ async CSV/PDF queues, AWS S3 storage, multi-currency (`AED` / `USD` / `EUR`).
- **v3:** WebSocket live shipment tracking, Terraform + AWS deployment (ECS/RDS).
