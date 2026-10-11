# TablePay Pilot Risk Checklist & Senior Engineer Review

> **Target**: Pilot deployment in 1 live dine-in restaurant  
> **Architecture**: Node.js + Express + TypeScript API (`apps/api`) & Next.js 14 Web PWA (`apps/web`)  
> **Core Operating Model**: **Zero Payment Gateways** — billing and financial settlement are conducted offline directly by restaurant staff.

---

## 1. Executive Summary & Readiness Verdict

| Category | Risk Level | Status | Top Mitigations Implemented |
| :--- | :---: | :---: | :--- |
| **Security & Auth** | Low |  Passed | JWT 15m/7d expiry, tenant-isolated Prisma extension, active user/tenant revocation |
| **Abuse / Outside Spam** | Medium |  Mitigated | IP & table rate limits, max 3 NEW orders cap, 3-rejection table freeze, 1-tap QR regenerate |
| **Flaky Wi-Fi / Poor Network**| Low |  Mitigated | LocalStorage cart, client-independent pricing, idempotency keys, WebSocket + 5s polling fallback |
| **Session Edge Cases** | Low |  Mitigated | 45-min served auto-rotation, floor view "ready to close" cue, auto-close cron |
| **Super-Admin Operations** | Low |  Built | Dedicated `/admin` UI, bulk table generation, 1-click tenant disable, full audit trail |

**Verdict**:  **APPROVED FOR 1-RESTAURANT PILOT** with standard staff briefing on keeping `autoAccept: false`.

---

## 2. Security Architecture & Threat Modeling

### 2.1 Authentication & Token Security
- **Access Tokens**: Short-lived (15 minutes), signed using `JWT_ACCESS_SECRET` (minimum 32-character random string enforced in production).
- **Refresh Tokens**: Long-lived (7 days), stored in `httpOnly`, `secure: true`, `sameSite: 'strict'` cookies to protect against XSS token exfiltration.
- **Instant Deactivation**: `requireAuth` validates that the calling `User` and `Restaurant` are actively flagged `isActive: true` in the database. Disabling an employee or restaurant immediately revokes their token access without waiting for JWT expiration.
- **Super-Admin Role Separation**: Dedicated `Role.SUPER_ADMIN` enum with dedicated `/admin` endpoints, bypassing tenant constraints while protecting against cross-tenant tampering.

### 2.2 Row-Level Multi-Tenant Isolation
- **Tenant Prisma Extension**: `apps/api/src/modules/tenant/tenant.prisma.ts` wraps all Prisma calls (`findMany`, `findFirst`, `create`, `update`, `delete`, `count`).
- **Guaranteed Scoping**: Injects `restaurantId: req.user.restaurantId` on every operation. Restaurant A cannot query, update, or read Restaurant B's menu, tables, sessions, or orders even if passing spoofed IDs in payloads.

### 2.3 QR Token Guessing & Cryptographic Entropy
- **Token Generation**: Tables use `crypto.randomBytes(16).toString('base64url')` which produces 22 URL-safe characters.
- **Entropy**: 128 bits of cryptographic entropy ($3.4 \times 10^{38}$ possible values).
- **Brute-Force Resistance**: Guessing a valid table token would require trillions of requests over billions of years.
- **Public Enumeration Protection**: Added `publicMenuIpRateLimiter` (60 requests per minute per IP) on `/public/restaurants/:slug/menu` and `/public/table-orders` to thwart automated token enumeration or scraping.

### 2.4 Input Validation & Injection Hardening
- **Sanitization**: `sanitizeText` strips all `<script>`, `<style>`, and raw HTML tags from `notes` and `customerNote`.
- **Zod Bounds**: Quantities clamped to 1–20 per item, max 30 line items per order, max 200 characters per note.
- **SQL Injection**: Parameterized SQL queries via Prisma and tagged template literals for daily order numbering.

---

## 3. Abuse Scenarios (Spam Orders from Outside Restaurant)

### Threat Vector
A guest photographs the table stand QR code or bookmarks `https://order.domain/r/bistro/t/token123` and later submits fake orders from home.

### Multi-Layer Defense-in-Depth

```
[ Incoming Order ]
       │
       ▼
 1. IP Rate Limiter (Max 10 orders / 10 min)
       │
       ▼
 2. Table Rate Limiter (Max 15 orders / 10 min)
       │
       ▼
 3. Unaccepted Orders Cap (Max 3 NEW orders per table)
       │
       ▼
 4. Rejection Freeze (3 REJECTED orders suspends table)
       │
       ▼
 5. Staff Visual Validation (Keep autoAccept: false during pilot)
```

1. **IP Rate Limit**: Clamped to 10 orders per 10 minutes per IP address.
2. **Table Rate Limit**: Clamped to 15 orders per 10 minutes per table.
3. **Pending Unaccepted Cap**: If a table already has 3 orders in `NEW` status, further submissions are rejected with HTTP 400: *"Please wait for the restaurant to accept your earlier orders"*.
4. **Repeated Rejection Freeze**: If a table session accumulates $\ge 3$ `REJECTED` orders, order creation is frozen with HTTP 403 `TABLE_SUSPENDED` until staff resets or closes the table.
5. **Instant QR Regeneration**: If a table QR code is publicly leaked, staff can tap **"Regenerate QR"** on the table dashboard. The old QR token becomes invalid (404) immediately and any open session is closed.
6. **Pilot Operational Rule**: Ensure `settings.autoAccept = false`. Waiters should only tap "Accept" after visually verifying guests are seated at the designated table.

---

## 4. Poor-Network & Flaky Connectivity Behavior

Inside busy restaurants, thick concrete walls, basements, or congested Wi-Fi frequently cause dropped connections.

| Failure Point | User Impact | System Defense Implemented |
| :--- | :--- | :--- |
| **Page Refresh** | Cart lost | Cart stored in browser `localStorage`. Persists across reloads. |
| **Timeout on "Place Order"** | Uncertainty if order went through | Client generates single `idempotencyKey` per cart. Retries with the same key return the existing order without creating duplicate tickets. |
| **Manipulated Client Prices** | Revenue loss | Server completely ignores client prices. Re-queries menu prices from DB and computes exact integer paise totals. |
| **WebSocket Disconnection** | Missing live status updates | Next.js frontend detects socket drop, displays connection status indicator, and automatically polls `/public/table-orders/since?cursor=...` every 5 seconds. |
| **No Internet Detected** | Blank error screen | Friendly offline banner with retry button. Retains existing cart state. |

---

## 5. Session Edge Cases (The "Forgotten Table" Problem)

### Threat Vector
Customer A finishes their meal, pays the waiter in cash/UPI, and leaves. Waiter forgets to click "Close Table". Customer B sits down 20 minutes later and scans the QR code.

### Solutions Implemented

1. **Stale Session Auto-Rotation**:
   When an order is submitted for a table that has an `OPEN` session:
   If all existing orders in the session are in terminal states (`SERVED`, `REJECTED`, `CANCELLED`) and the last order was placed $> 45$ minutes ago:
   The system automatically closes the old session (`closedBy: 'AUTO'`) and opens a brand-new session for Customer B! Customer B will never inherit or see Customer A's order history.
2. **Floor Dashboard Visual Cue**:
   On `/dashboard/tables`, when all orders on an occupied table are marked `SERVED`, a prominent banner lights up:
   `🛎️ All orders served — Ready to close table` with an illuminated **"Close Table"** button.
3. **Background Inactivity Cron**:
   `sessionCleanup.job.ts` runs every 10 minutes and closes any table inactive for longer than `SESSION_AUTO_CLOSE_HOURS` (default: 4 hours).

---

## 6. Super-Admin Operations Guide (`/admin`)

Located at `/admin` (protected by `Role.SUPER_ADMIN`).

### Capabilities
- **Create Restaurant**: Provisions new tenant with custom slug, contact phone, tax rate, and ordering toggles.
- **Create Owner Account**: Assigns `ADMIN` user to the restaurant with bcrypt-hashed credentials.
- **Bulk Table Generation**: Generates $N$ tables (e.g. 10 tables: "Table 1" to "Table 10") with 22-character collision-resistant QR tokens.
- **Live Activity Telemetry**: View total orders, orders today, open sessions, and last activity timestamp per restaurant.
- **Instant Tenant Kill Switch**: 1-click enable/disable toggle. Disabling a restaurant immediately stops all guest ordering and revokes staff access.
- **Immutable Audit Trail**: All administrative operations (`CREATE_RESTAURANT`, `CREATE_OWNER`, `BULK_CREATE_TABLES`, `TOGGLE_RESTAURANT_STATUS`) are recorded with user, timestamp, target, IP, and metadata.

---

## 7. Pilot Day 1 Operational Protocol

### Morning (Pre-Opening)
- [ ] Log in to `/admin` and confirm restaurant status is **Active**.
- [ ] Open `/dashboard/tables/manage` and print the printable QR sheet (`/tables/qr-sheet`).
- [ ] Affix QR standees to corresponding tables (Table 1 standee on Table 1).
- [ ] Staff logs in to `/dashboard/orders` on the manager tablet and taps **"Enable Sound"** to unlock audio alerts.
- [ ] Kitchen staff opens `/kitchen` on the kitchen tablet.
- [ ] Verify `autoAccept` is set to **false** in `/dashboard/settings`.

### During Service
- [ ] When a guest sits down, they scan the QR code to browse and order.
- [ ] Manager tablet chimes when an order arrives in the **New** column.
- [ ] Staff visually checks Table #N, taps **Accept**, and the ticket immediately transfers to the Kitchen Display System (KDS).
- [ ] Kitchen taps **Bump Ticket** to move Accepted ➔ Preparing ➔ Ready.
- [ ] Waiter delivers dishes to table and taps **Mark Served**.
- [ ] When guest finishes meal and pays offline, waiter taps **Close Table** to free up the session.

### Evening (Closing)
- [ ] Check `/dashboard/tables` and ensure all tables are closed.
- [ ] Check `/dashboard/reports` for today's order count and estimated operational revenue.
- [ ] Toggle **"Accepting Orders"** to OFF in `/dashboard/settings` if kitchen is closed for the night.
