# Medical Device Passport

**Özel Mersin Akademi Hastanesi — Tıbbi Cihaza Dijital Kimlik Sistemi**

A digital identity for every medical device in the hospital.

- Each device gets a unique QR code that never repeats.
- The printed label is attached to the device in a clear, safe place.
- Scanning the code with a phone camera opens that device's page: its details plus the full
  maintenance and calibration history.
- Biomedical engineers find what they need in seconds instead of searching paper files.

Staff sign in to manage devices, record maintenance, import inventories from Excel and print QR
labels. Anyone who scans a label sees that single device only, never the whole inventory.

## Features

- Public device page opened by QR (`/d/<device id>`), with maintenance / calibration log
- Staff area: device list and search, add / edit devices, maintenance and calibration records
- Excel import with column mapping (unmapped columns are preserved in "extra information")
- Printable QR labels (hospital logo in the code, readable text beside it)
- Roles: `admin` and `engineer`; admins grant engineer access from the Team page
- Sign-in protected by Cloudflare Turnstile, verified server-side

## Tech stack

TanStack Start (React 19, SSR) · Vite · TypeScript · Tailwind CSS 4 · shadcn/ui · TanStack Query ·
Supabase (Postgres, Auth, Row Level Security) · Cloudflare Workers.

## Requirements

- [Bun](https://bun.sh) 1.x (the lockfile is `bun.lock`)
- Node.js `^20.19.0 || >=22.12.0` (see `.nvmrc`)
- A Supabase project with the schema in `drizzle/migrations/*.sql` applied
- A Cloudflare account (free plan is enough)

## Local development

```sh
bun install
cp .env.example .env     # fill in the Supabase values
bun run dev
```

In development Turnstile automatically uses Cloudflare's public **test** keys, so no extra
setup is needed. Other scripts: `bun run build`, `bun run test`, `bun run lint`, `bun run format`.

## Configuration

| Variable                                             | Where             | Purpose                                                                                  |
| ---------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | build time        | Browser Supabase client                                                                  |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`           | Worker runtime    | Server-side calls. Written into the Worker `vars` at build time from the `VITE_*` values |
| `VITE_TURNSTILE_SITE_KEY`                            | build time        | Public Turnstile site key. Required for production builds                                |
| `TURNSTILE_SECRET_KEY`                               | Worker **secret** | Turnstile secret key used for server-side verification. Never commit it                  |

The Supabase publishable key is public by design; data is protected by Row Level Security.
Without `VITE_TURNSTILE_SITE_KEY` a production build disables sign-in, and without
`TURNSTILE_SECRET_KEY` the server rejects every sign-in (fails closed).

## Deploy to Cloudflare Workers

1. Create a Turnstile widget (Cloudflare dashboard → Turnstile) for your Workers domain and
   `localhost`; note the **site key** and **secret key**.
2. Put the site key in `.env` as `VITE_TURNSTILE_SITE_KEY` (or set it as a build variable if
   you use Workers Builds).
3. Log in and build:

   ```sh
   bunx wrangler login
   bun install
   bun run build
   ```

4. Store the secret and deploy (the worker name is `medical-device-passport`):

   ```sh
   bunx wrangler secret put TURNSTILE_SECRET_KEY   # paste the secret when prompted
   bun run deploy                                   # wrangler deploy
   ```

   `bun run deploy:dry-run` validates the bundle without publishing.

5. In your Supabase project's Auth settings, add the deployed URL (and any custom domain) to
   the allowed redirect URLs so confirmation e-mails return to the right site.
6. Print QR labels **from the final production address** — the code encodes the page origin.

### Custom domain

Add a custom domain to the Worker in the Cloudflare dashboard (Workers → Settings → Domains),
then update the Turnstile widget's hostnames and the Supabase redirect URLs.

## Access control

The first account created in an empty database becomes `admin`; later sign-ups have no access
until an admin grants the `engineer` role on the **Team** page. To promote an account to
`admin`, run in the Supabase SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'person@example.org'
on conflict do nothing;
```

## Project layout

```
src/routes/            file-based routes (/, /auth, /d/$deviceId, staff pages)
src/lib/               device logic, Excel import, UI strings (src/lib/strings.ts)
src/lib/*.functions.ts server functions (public device read, Turnstile-protected auth)
src/integrations/      Supabase clients and generated types
drizzle/               database schema migrations
```

All interface copy and the hospital name live in `src/lib/strings.ts`.
