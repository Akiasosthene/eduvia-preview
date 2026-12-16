# Eduvia — Phase 1

Bilingual (FR default / EN) international-mobility agency website with a database-backed CMS, quote calculator, consultation booking, contact form, JWT auth and an in-app email outbox.

Stack: **FastAPI** (Python 3.11) · **React 19 + TypeScript + Tailwind** (CRA/craco) · **MongoDB 7** · Docker Compose.

## Repository layout

```
backend/            FastAPI app
  server.py         app, routers, indexes, startup seed
  core.py           db, i18n resolve, JWT/bcrypt, role guards
  cms.py            generic CMS CRUD (draft/publish per language) + media library
  public.py         public API, quote calculator, booking slots, contact, sitemap
  auth_routes.py    register / login (lockout) / Google (Emergent) / me
  admin_routes.py   leads, quotes, bookings, messages, email outbox, users
  emails.py         outbox + optional SMTP delivery, FR/EN templates
  seed.py           demo + business seed data (python seed.py --reset)
  seed_assets/      logo, favicon, hero/destination images copied to the media volume on seed
frontend/           React app (src/i18n/fr.ts, en.ts hold every UI string)
docker-compose.yml  mongo + backend + frontend (nginx)
.env.example
```

## Quick start (VPS / Docker)

```bash
git clone <repo> eduvia && cd eduvia
cp .env.example .env          # then edit: JWT_SECRET, CORS_ORIGINS, DB_NAME, SMTP_*
docker compose up -d --build
```

The site is served on port `HTTP_PORT` (default 80) by nginx, which proxies `/api/*` and `/sitemap.xml` to the backend. Put a TLS reverse proxy (Caddy, Traefik, or Hostinger's nginx + certbot) in front of it for HTTPS.

On first start, when the database is empty, the backend seeds demo users, content and media automatically.

### Environment variables (backend)

| Var | Required | Description |
|---|---|---|
| MONGO_URL | yes | set by compose to `mongodb://mongo:27017` |
| DB_NAME | yes | database name |
| CORS_ORIGINS | yes | comma-separated allowed origins |
| JWT_SECRET | yes | secret for signing JWTs |
| STORAGE_BACKEND | yes | `local` (default for VPS/Docker: files on the `media_data` volume) or `emergent` (Emergent object storage, only when hosted on Emergent; uses the platform-injected `EMERGENT_STORAGE_KEY`) |
| MEDIA_DIR | local only | set by compose to `/data/media` (Docker volume `media_data`) |
| SPA_INDEX_URL | yes | URL of the raw SPA index.html the backend uses for server-rendered SEO head (compose: `http://frontend:8080/index.html`; preview: `http://localhost:3000/`) |
| PROXY_HOPS | yes | number of trusted reverse proxies appending to X-Forwarded-For (1 = bundled nginx); used for the contact-form rate limit |
| GOOGLE_AUTH_ENABLED | no | `true` only on Emergent hosting (Emergent-managed Google sign-in); button hidden otherwise |
| SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASSWORD / SMTP_FROM | no | when SMTP_HOST is set, queued emails are sent and marked `sent` (or `failed` with the error). Port 465 = SSL, other ports = STARTTLS |

Frontend build arg `REACT_APP_BACKEND_URL` (compose: `PUBLIC_API_URL`) — leave empty to call the API on the same origin.

## Seed / reset

```bash
docker compose exec backend python seed.py          # seed only if empty
docker compose exec backend python seed.py --reset  # wipe content, users, requests and reseed
```

Demo accounts (fictional): see `memory/test_credentials.md` — admin, editor, 2 consultants, 3 clients (student / worker / PR candidate). **Change or delete them before going live.**

## Backup & restore

```bash
# Backup database + media volume
docker compose exec -T mongo mongodump --archive --gzip --db "$DB_NAME" > backup-$(date +%F).archive.gz
docker run --rm -v eduvia_media_data:/data -v "$PWD":/backup alpine tar czf /backup/media-$(date +%F).tgz -C /data .

# Restore
docker compose exec -T mongo mongorestore --archive --gzip --drop < backup-YYYY-MM-DD.archive.gz
docker run --rm -v eduvia_media_data:/data -v "$PWD":/backup alpine sh -c "cd /data && tar xzf /backup/media-YYYY-MM-DD.tgz"
```

(The volume name prefix is the compose project name — `docker volume ls` to check.)

## Local development without Docker

```bash
# backend
cd backend && pip install -r requirements.docker.txt
# create backend/.env with MONGO_URL, DB_NAME, CORS_ORIGINS, JWT_SECRET, MEDIA_DIR
uvicorn server:app --reload --port 8001
# frontend
cd frontend && yarn install && REACT_APP_BACKEND_URL=http://localhost:8001 yarn start
```

## Key concepts

- **Localized URLs**: `/fr/...` and `/en/...`; page slugs are edited per language in the CMS. `/` and any unprefixed path redirect to the saved language (FR by default).
- **CMS model**: every item (`content` collection) has a `draft` containing `{fr, en}` values for translatable fields, and `published.fr` / `published.en` snapshots. Publishing a language snapshots only that language. Missing EN values fall back to FR. Drafts are only visible through `?preview=1` for logged-in admin/editor users.
- **Quote reference**: `EDV-Q-YYYY-NNNN` (atomic counter); bookings `EDV-B-YYYY-NNNN`.
- **Booking**: slots are generated from CMS weekly hours / slot length / blocked dates in Africa/Abidjan time; a unique index on confirmed slots prevents double booking.
- **Storage abstraction** (`backend/storage.py`): `put/get/delete` on relative keys (`public/...` for CMS media; `private/<owner>/...` reserved for Phase 2 documents). Files are never served directly: `/api/media/<file>` looks up the DB record (visibility `public`) and streams it from the active backend, so private files can later be served only through authorized endpoints. Limits: images ≤ 10 MB, videos ≤ 100 MB, PDF ≤ 20 MB. The Emergent preview runs with `STORAGE_BACKEND=emergent`; Docker uses `local`. Switching backends does not migrate files — reseed or copy them.
- **API docs**: OpenAPI at `/api/openapi.json`, Swagger UI at `/api/docs`. Sitemap at `/sitemap.xml`.
