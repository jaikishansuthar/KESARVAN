# KESARVAN

Next.js App Router storefront and staff dashboard with Better Auth, Drizzle and PostgreSQL. The local preview uses embedded PostgreSQL via PGlite. This is a development implementation. Keep demo data and credentials separate from live orders.

## Where to edit the storefront

| Area | File |
| --- | --- |
| Site-wide HTML, fonts and metadata | `app/layout.tsx` |
| Shared header, main content and footer placement | `app/(storefront)/layout.tsx` |
| Announcement, desktop and mobile menus, search and shopping bag drawer | `components/layout/Header.tsx` |
| Footer columns, newsletter and analytics consent | `components/layout/Footer.tsx` |
| Shared brand mark | `components/layout/Logo.tsx` |
| Menu entries and policies | `lib/data.ts` (`nav`) and `components/layout/navigation.tsx` |
| Responsive styling | `app/globals.css` |

The storefront route group shares a layout without adding a URL prefix. The dashboard in `app/admin/page.tsx` uses only the root layout.

## Run locally

Tested with Node 26.14 and pnpm 10.34.9. From a fresh checkout in PowerShell, run the following commands. Preserve any existing .env.local.

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
node -p "require('crypto').randomBytes(40).toString('hex')"
```

Put the generated value in BETTER_AUTH_SECRET. Set BETTER_AUTH_URL to the exact origin without a trailing slash. Leave DATABASE_URL empty and DEMO_MODE=true. Run `pnpm dev` for http://localhost:3000. This workspace uses http://localhost:3001 and `pnpm dev -p 3001`.

The first request initializes LOCAL_DB (default .localdb, this preview uses .demo-preview). Only one process may open that directory at a time. Stop the server before running database scripts on it. To start a separate demo, choose a fresh LOCAL_DB directory and restart.

Demo initialization adds 40 products with four weights each, content and SWEET10 for 10% off a minimum ₹500 purchase. Prices are stored in paise and weights in grams. Sixteen generated product images are reused across the sample range. Replace them and the hero with approved images before launch. Demo COD writes a local order. Demo shipping estimates do not dispatch parcels. There are no seeded reviews or staff credentials.

### PostgreSQL

For local PostgreSQL set POSTGRES_PASSWORD and DATABASE_URL in .env.local. Use the format `postgresql://bikaner:URL_ENCODED_PASSWORD@127.0.0.1:5432/bikaner`. Start PostgreSQL with `docker compose --env-file .env.local up -d`. Once ready, run `pnpm migrate` and restart the app. The migration applies db/001.sql in a transaction. With demo mode enabled it also seeds an empty catalog from lib/data.ts. Use a separate empty production database with demo mode disabled. Changing the flag does not remove earlier demo records.

### First owner

1. Register at /register. Verify the account holder independently. From that signed-in browser read user.id at /api/auth/get-session or query `SELECT id,email FROM "user" WHERE email = 'your-address@example.com'` on the correct database.
2. Stop the local server if using PGlite. Run `pnpm grant ACCOUNT_ID owner` with the trusted ID. The command replaces that account's staff role.
3. Restart if needed, sign in and open /admin. Other roles are admin, store, inventory, editor and support. Grant the minimum access needed.

The dashboard handles product records, variants and stock, order operations, percentage coupons, content, moderation and recent activity. Product editing includes JSON fields. Refer to lib/data.ts for the product shape and CMS key names. For a clean live database populate content including announcement, headline, description, hero, about, contact, location, WhatsApp, policies and FAQs. Check navigation and every content page. Only publish verified products with accurate photos, weights, prices, stock, ingredients, allergens, storage instructions and shelf life.

## Images and fonts

Place approved photos in public/products before building. Enter paths like /products/kaju.webp in product JSON or the hero content field. Replace old external URLs with local paths. Use a new filename when replacing a photo. Next.js serves responsive images via next/image and self-hosts the two variable fonts via next/font/local.

## Deployment and integrations

Use a Node host with managed PostgreSQL. Supply settings from .env.example through the host secret manager. Set DEMO_MODE=false, an HTTPS BETTER_AUTH_URL, a new BETTER_AUTH_SECRET, and a private, TLS-enabled DATABASE_URL. Size the connection pool for the number of instances. Keep secrets out of Git. Run `pnpm install --frozen-lockfile`, back up the database, run `pnpm migrate` once from the release workspace, then `pnpm build` and `pnpm start`. Route HTTPS traffic to the Node port. Do not use PGlite on ephemeral or multi-instance hosting.

| Service | Configuration and verification |
| --- | --- |
| Razorpay | Set RAZOR_KEY, RAZOR_SECRET and RAZOR_WEBHOOK_SECRET. Register POST /api/webhook for payment.captured with the same webhook secret. Use test keys for staging. Verify matching amounts, captures, duplicates, cancellations and delayed notifications against the provider dashboard. |
| Shiprocket | Supply SHIPROCKET_TOKEN, PICKUP_PIN, PICKUP_LOCATION, BOX_LENGTH, BOX_WIDTH, BOX_HEIGHT and PACKAGING_KG. Verify pickup details, package dimensions, token renewal, rates and COD serviceability. Staff initiate shipment creation. Check carrier status manually. |
| Resend | Set RESEND_KEY and MAIL_FROM with a verified sender. Test password resets and order receipts. |
| Scheduled work | Set a random CRON_SECRET. Schedule POST /api/jobs every five minutes with an Authorization header of `Bearer YOUR_CRON_SECRET`. Monitor payment reconciliation and queued mail. Manually investigate unresolved attempts, late captures and refunds. |
| Discovery and analytics | Configure SEARCH_CONSOLE, GA_ID and CLARITY_ID as applicable. Check consent, canonical URLs, structured data, /robots.txt, /sitemap.xml and /feed.json on the final domain. Verify actual map and WhatsApp destinations. |

### Backup and recovery

Enable managed snapshots and point-in-time recovery. Take an encrypted off-host backup before releases. With PostgreSQL tools and connection strings supplied securely in the shell, run the following. The restore target must be a separate empty database.

```powershell
pg_dump --format=custom --file=shop.dump --dbname=$env:DATABASE_URL
pg_restore --exit-on-error --no-owner --no-acl --dbname=$env:RESTORE_DATABASE_URL shop.dump
```

Keep dumps outside the repository. Restrict access and rehearse restores. Verify order counts, stock, users, staff roles and content before switching traffic. Back up media separately and reconcile provider events since the snapshot before reopening checkout.

## Verification and performance audit

Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then `pnpm e2e`. Browser tests need Chrome and free port 3249. The runner starts the production build against a separate .testdb directory. Use development secrets only.

Local results included four passing unit tests and eight passing browser/API tests covering quoting, coupons, inventory contention and replay, discovery, wishlist, offline fallback, sitemap, missing products, COD checkout, tracking, registration, access control brand and image rendering, motion preferences, removed routes and a homepage performance sample.

Chrome at 390 × 844, 4× CPU slowdown, 100 ms latency, 500,000 bytes/s download and 100,000 bytes/s upload, fresh browser and warm local database. With responsive Next.js images the latest local run measured 1.15 s LCP, 102 ms response start, 0.027 summed layout shifts and 521,972 bytes of resource transfer. The sum is a diagnostic, not standardized CLS. These samples do not establish field performance, INP or a Lighthouse score.

## Launch checklist and remaining scope

- [ ] Replace all illustrative branding, static shop copy and sample assets. Obtain merchant approval for product disclosures, legal policies, taxes, delivery promises and contact details.
- [ ] Test a clean managed PostgreSQL migration and restore, role permissions, concurrent checkouts and all provider flows in staging. No live payment, dispatch, or email was verified.
- [ ] Complete tax invoices, separate billing options, payment retries, refund reconciliation, shipment status syncing and label workflows before relying on automated fulfillment. The printable receipt does not provide GST invoicing.
- [ ] Review staff MFA, distributed rate limits, secrets rotation, logging, alerting, retention and incident recovery. Run security, accessibility, cross-browser, load and production Lighthouse checks. Monitor real-user performance after rollout.
- [ ] Plan remaining admin work including detailed reports, CSV workflows, scheduled CMS changes, broader settings, batch expiry and warehouse management.
- [ ] Expand product galleries, personalization, search, analytics and structured gift-box assembly. The current gift flow uses cart items and a gift note.
#   S w e e t - N a m k e e n  
 
