# Kindred

**Different lives. Shared feelings. One world.**

Kindred is a signup-free global human connection platform where visitors exchange anonymous letters across borders, give and receive genuine human kindness, and ask or answer cross-cultural life questions — without followers, likes, feeds, or mandatory accounts.

---

## Architecture Overview

```text
Kindred/
├── frontend/              # Angular 20+ standalone app, Bootstrap 5 SCSS, Lucide icons
├── backend/               # NestJS 12 REST + Socket.IO + Web Push API + Prisma ORM
├── scripts/               # Custom asset generation script (webp + png export)
└── package.json           # Workspace scripts
```

### Core Capabilities

1. **Letters Across the World** (`/letters`, `/letters/write`, `/letters/:id`)
   - Write private (queue-matched stranger delivery) or public letters with optional country preferences.
   - Atomic `delivery_queue` matching and `letter_deliveries` deduplication prevent double-delivery or self-delivery.
   - Strict access enforcement keeps private letters visible only to their author and matched recipient.
2. **A Little Kindness** (`/kindness`, `/kindness/request`, `/kindness/give`)
   - Request encouragement by category or surprise, or respond to an open human request.
   - Never fabricates AI/automated messages as genuine human submissions.
   - Four anonymous appreciation responses (`This made me smile.`, `I needed this today.`, `Thank you, stranger.`, `I appreciate your words.`).
3. **Borrow My Perspective** (`/perspectives`, `/perspectives/ask`, `/perspectives/:id`)
   - Ask open questions across Culture, Education, Relationships, Lifestyle, Career, Travel, and Personal Development.
   - Grouped answers, private appreciation notes, saving moments, reporting, and mutual-consent private conversations.
4. **Signup-Free Continuity** (`/session-recovery`)
   - Server-managed random anonymous identities backed by `HttpOnly` `kindred_sid` cookies + `X-Kindred-Csrf` protection.
   - Optional single-use recovery codes (`KND-XXXX-XXXX-XXXX-XXXX`), stored strictly as keyed HMAC-SHA256 hashes.
5. **Three-Channel Notification System** (`/inbox`)
   - Persistent MySQL inbox (`inbox_notifications`), real-time Socket.IO events (`/ws`), and optional browser Web Push (VAPID) requested only after meaningful interaction.
6. **Safety, Moderation & Privacy** (`/safety`, `/privacy`)
   - Rate limiting (`@nestjs/throttler`), `sanitize-html` plain-text sanitization, PII/spam/abuse filtering, deduplicated abuse reporting with auto-escalation, bidirectional user blocking, and mutual-consent gating before private chat opens.

---

## Prerequisites

- **Node.js**: `22.12+` (`.node-version` pins `22.23.5` for `fnm` / `nvm`)
- **Local MySQL 8 / MariaDB 10.4+** running on `localhost:3306`

---

## Local Setup

### 1. Create the local database

Ensure local MySQL/MariaDB is running, then create the `kindred` schema:

```sql
CREATE DATABASE IF NOT EXISTS kindred CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure backend environment

Copy the example environment file and configure local secrets:

```bash
cp backend/.env.example backend/.env
```

Generate VAPID keys for optional Web Push notifications and place them in `backend/.env`:

```bash
npx --prefix backend web-push generate-vapid-keys
```

Also set a strong 64-character random hex value for `SESSION_HMAC_SECRET` in `backend/.env`. Never commit `.env` files.

### 3. Install dependencies & run Prisma migrations

```bash
npm install
npm --prefix backend install --legacy-peer-deps
npm --prefix frontend install
```

Apply the database schema migrations and generate the Prisma client:

```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
```

*(Optional — development only)* Seed curated sample letters, perspective questions, and open kindness prompts:

```bash
npm run seed:dev
```

> `prisma/seed.ts` explicitly aborts if `NODE_ENV=production` so sample content never enters production environments.

---

## Running Locally

Start both servers in separate terminals:

```bash
# Terminal 1 — NestJS API & Socket.IO (http://localhost:3100)
npm run dev:backend

# Terminal 2 — Angular SPA with API/WS proxy (http://localhost:4200)
npm run dev:frontend
```

- **App URL**: `http://localhost:4200`
- **Swagger / OpenAPI Docs**: `http://localhost:3100/api/docs`
- **Health Check**: `http://localhost:3100/api/health`

---

## Testing & Verification

```bash
# Backend unit tests (Vitest)
npm --prefix backend test

# Backend end-to-end integration tests against local MySQL
npm --prefix backend run test:e2e

# Backend type-aware lint & build
npm --prefix backend run lint
npm --prefix backend run build

# Frontend production build & unit tests
npm --prefix frontend run build
npm --prefix frontend test -- --watch=false --browsers=ChromeHeadless
```
