# Eduvia — PRD / build log

## Original problem statement
Build PHASE 1 of "Eduvia" (FastAPI + React/TS/Tailwind + MongoDB): bilingual FR/EN international-mobility agency website modelled on successwaymali.com, a database-backed CMS (FR/EN fields, draft/preview/publish per language), quote calculator, consultation booking, contact, JWT auth + Emergent Google behind a flag, in-app email outbox with optional SMTP, local-disk media, Docker deliverables, seed data. Full spec: /app/memory/product/overview.md, phase1/requirement.md (REQ-1..62), phase1/journeys.md (JRN-1..28).

User choices: exact destination service lists (Canada/France/Ireland/China) plus general services; GOOGLE_AUTH_ENABLED ON in preview, OFF in .env.example; calculator seed: Essentiel (base = 350k France / 400k Ireland), Premium +150k, Logement +50k, Accueil aéroport +25k, 1/2/3 instalments, BIENVENUE10 −10 %, XOF+EUR; admin@eduvia.demo.

## Architecture
- Backend: core.py (db, i18n resolve, JWT/bcrypt, role guards, refs), cms.py (generic `content` collection CRUD with draft + published.{fr,en}, reorder, archive, media library on MEDIA_DIR), public.py (bootstrap, pages by localized slug, calculator, pricing, bookings with a unique slot index, contact with a rate limit, sitemap), auth_routes.py, admin_routes.py (records), emails.py (outbox + SMTP), seed.py.
- Frontend (TS): react-i18next (src/i18n/fr.ts, en.ts), localized routes /fr|/en, CMS-driven page renderer with 19 section types, admin CMS (generic schema-driven editor with FR/EN side by side, sections DnD, menus, settings, media, records).
- Docker: backend/Dockerfile, frontend/Dockerfile (+nginx.conf), docker-compose.yml (mongo, backend, frontend, volumes mongo_data + media_data), .env.example, README.

## Implemented (2026-12-15)
- All public pages and the JRN-1..28 flows. Testing agent iteration_1: backend 27/27 pass, frontend all journeys pass except a booking overflow at 375px. That bug, the X-Forwarded-For rate-limit bypass, a booking ref used up by a 409, `preview=true` and system-page hard delete were fixed afterwards.

- 2026-12-15: storage abstraction backend/storage.py (STORAGE_BACKEND=local for VPS/Docker, emergent in preview); media served through /api/media/<file> after a DB lookup; ready for Phase 2 private documents.

## Backlog
- P1: Phase 2 client portal (applications, documents, messaging, invoices).
- P1: Phase 3 consultant portal; Phase 4 CRM/finance/exports/audit.
- P2: Media reference check before delete; server-side token revocation; SSR/prerender for SEO (meta is client-side via react-helmet).
- P2: Lighthouse performance audit (Q-1) on the production build.
