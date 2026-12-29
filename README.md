# FreightFlow — Multi-Tenant Logistics, Inventory & UAE VAT ERP

A modular full-stack ERP platform built for UAE logistics and trading SMEs to manage multi-warehouse inventory, shipment fulfillment, and automated **5% UAE VAT** invoicing.

> **Architecture Goal:** Designed as a **Modular Monolith** so v1 ships fast and scales cleanly into an enterprise system (Redis caching, BullMQ async jobs, AWS S3 PDFs, multi-currency, and full audit trails) without rewrites.

---

## Architecture

```mermaid
flowchart LR
  Web["React + TypeScript + Vite<br/>(apps/web)"] -->|REST + JWT| API["Node.js + Express + TS<br/>(apps/api)"]
  API --> Prisma["Prisma ORM<br/>(Transactional)"]
  Prisma --> PG[("PostgreSQL 16<br/>Multi-Tenant Schema")]
  API -.->|"v2 Planned"| Redis[("Redis + BullMQ<br/>Queues & Cache")]
  API -.->|"v2 Planned"| S3["AWS S3<br/>Invoice PDFs"]
```

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, Lucide Icons
- **Backend:** Node.js, TypeScript, Express, Prisma ORM, Zod validation, JWT + RBAC, Swagger/OpenAPI
- **Database:** PostgreSQL (immutable stock movement ledger, transactional stock deductions, multi-tenant org scoping)
- **DevOps:** Docker Compose, Nginx, GitHub Actions CI

## Key v1 Features

- **Auth & RBAC:** JWT authentication with `ADMIN`, `WAREHOUSE_MANAGER`, `ACCOUNTANT`, and `STAFF` roles, plus a **1-click Recruiter Demo Login**.
- **Multi-Warehouse Inventory:** Track SKUs across UAE hubs (`DXB-JAFZA`, `DXB-ALQUOZ`, `SHJ-SAIF`) with low-stock detection and an immutable `stock_movements` ledger.
- **Transactional Orders:** Creating an order atomically validates stock, deducts warehouse quantities, writes ledger entries, and issues a **5% UAE VAT invoice** inside a single PostgreSQL transaction.
- **OpenAPI / Swagger Docs:** Interactive API documentation at `/api/docs`.

## Project Structure

```text
freightflow/
├── apps/
│   ├── api/                 # Modular monolith REST API
│   │   ├── prisma/          # Schema & UAE demo seed data
│   │   └── src/
│   │       ├── config/      # Env validation, Prisma singleton, Swagger
│   │       ├── middleware/  # JWT auth, RBAC, Zod validator, error handler
│   │       └── modules/     # auth, dashboard, warehouses, inventory, orders, invoices
│   └── web/                 # React + TS dashboard
│       └── src/
│           ├── components/
│           ├── lib/
│           ├── pages/
│           └── types/
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## Quick Start (Local Development)

### Option A: With Docker (Postgres + Redis)
```bash
docker compose up postgres redis -d
```

### Option B: Without Docker (Zero-setup Free Cloud Postgres)
Create a free database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy the connection string into `apps/api/.env`.

### Run the App
```bash
# 1. Install dependencies (monorepo root)
npm install

# 2. Configure API environment
cp apps/api/.env.example apps/api/.env
# (Edit DATABASE_URL in apps/api/.env)

# 3. Push schema & seed UAE demo data
npm run db:generate
npm run db:push
npm run db:seed

# 4. Run API & Web in separate terminals
npm run dev:api   # http://localhost:4000 (Docs: /api/docs)
npm run dev:web   # http://localhost:5173
```

**Seeded Demo Account:** `admin@freightflow.ae` / `Demo@1234` (or click **Try Recruiter Demo Account** on the login page).

## Scalability Roadmap

- **v1.5 (Next):** Bulk CSV product/order import with checksum & row-level validation, Audit Log viewer, Jest + Supertest integration tests.
- **v2:** Redis caching, BullMQ async PDF invoice generation, AWS S3 storage, multi-currency (AED/USD/EUR).
- **v3:** Full self-serve multi-tenancy, WebSocket live shipment tracking, Terraform + AWS deployment (ECS/RDS).
