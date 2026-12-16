# Requirements: Eduvia

## Core Value
A bilingual (FR default / EN) international-mobility agency platform for African students, workers and PR candidates: a conversion-focused public website modelled closely on https://www.successwaymali.com/ (home with hero + book-a-call, about, services, pricing with installments, online quote "devis", student registration [university placement / short professional training], student login, contact), run by a genuine database-backed CMS, plus a student portal, consultant portal and CRM. Independently deployable on a Hostinger VPS via Docker Compose.

Brand: Eduvia — "Chaque voyage, une éducation…" / "Every journey, an education…". Colours light blue (#29B6F6-ish), dark blue (#0D47A1-ish), orange (#F57C20-ish), white. Logo + flyer uploaded (artifact ids 1ca12628-d77c-422d-b269-9057f07ec2a1 = logo, 2b0e2b42-8dbc-4c22-ba61-4f4a620d7558 = flyer).

## Personas & Roles
- Visitor (public, anonymous): browses, requests a quote, books a consultation, contacts.
- Client (student / worker / PR candidate): registers, applies, uploads documents, books appointments, messages consultant, sees quotes/invoices/payments.
- Consultant (staff): manages assigned clients, reviews applications & documents, notes, tasks, messaging, appointments.
- Admin (super admin): CMS, CRM, staff & roles, finance, reports, exports, audit logs.
- Editor (optional configurable role): CMS-only access. Roles/permissions are configurable by admin.

## Features
| id | feature | persona | phase |
|---|---|---|---|
| F-1 | Full i18n FR (default) / EN, FR\|EN switcher on every interface, no hardcoded UI strings, preference remembered (localStorage + user profile) | all | 1 |
| F-2 | Localized URLs (/fr/..., /en/...), localized SEO metadata, hreflang tags, sitemap | visitor | 1 |
| F-3 | Auth: email+password (JWT) and Emergent-managed Google sign-in; roles admin/editor/consultant/client | all | 1 |
| F-4 | Public pages: Home, About, Services, Destinations list, destination detail, Pricing, Quote, Book consultation, Register, Login, FAQ, Contact, Blog/News + categories, Legal pages | visitor | 1 |
| F-5 | Destinations Canada, France, Ireland, China with the service lists in the brief; CMS-editable/removable/expandable | visitor/admin | 1 |
| F-6 | Pricing: France 350,000 FCFA, Ireland 400,000 FCFA, Canada & China "Request a quote"; assistance fees disclaimer; promotions, discounts, currencies, installments, packages configurable | visitor/admin | 1 |
| F-7 | Dynamic quotation calculator (destination, service/package, options, installments, promo) → saved quote request with reference + lead | visitor | 1 |
| F-8 | Book a consultation (date/time slot, channel) → saved booking + lead | visitor | 1 |
| F-9 | Contact form + editable contact info (phone +225 07 89 80 67 02, WhatsApp +225 07 48 747 678) + floating WhatsApp button | visitor | 1 |
| F-10 | CMS: branding (logo, favicon, colours, typography), menus/submenus, home sections, hero banners/campaigns, texts/photos/videos, destinations, services/offers, prices/discounts, calculator rules, scholarships, universities, testimonials, blog posts/categories, FAQ, contact, social links, footer, SEO, legal pages | admin/editor | 1 |
| F-11 | CMS: media library, page section editor, drag-and-drop section ordering, draft/preview/publish, independent FR & EN fields and publication per language, create new pages & destinations without code | admin/editor | 1 |
| F-12 | In-app email outbox (all outgoing emails rendered in recipient language and viewable in admin); SMTP sending activates when SMTP env settings are provided | admin | 1 |
| F-13 | Docker + Docker Compose, README (install, env, DB init/seed, backup/restore), GitHub-ready | admin | 1 (finalized 4) |
| F-14 | Client registration with profile type (student / worker / PR candidate), personal profile, preferred language | client | 2 |
| F-15 | Destination & service selection, online application submission with separate configurable workflows per profile type | client/admin | 2 |
| F-16 | Client dashboard: progress tracking, application history, notifications | client | 2 |
| F-17 | Document checklist per workflow + secure private uploads (server-side authorization, never public) | client | 2 |
| F-18 | Appointment booking from portal; messaging with consultant | client | 2 |
| F-19 | Client view of quotations, invoices (FR/EN PDF), payment status | client | 2 |
| F-20 | Consultant: assigned clients, application review, status updates, follow-up history | consultant | 3 |
| F-21 | Consultant: document verification (approve/reject with reason), internal notes (never visible to client) | consultant | 3 |
| F-22 | Consultant: messaging, appointment management, tasks & reminders, activity dashboard | consultant | 3 |
| F-23 | CRM: client database, lead management (from quotes/bookings/contact), pipeline & conversion | admin | 4 |
| F-24 | Admin: application management, staff management, role-based permissions editor | admin | 4 |
| F-25 | Finance: quotation & invoice management, manual payment tracking (cash/transfer/Mobile Money recorded by staff), installments, financial reports | admin | 4 |
| F-26 | Appointment calendar, document management, marketing campaigns, destination & conversion statistics | admin | 4 |
| F-27 | Excel & CSV exports, audit logs | admin | 4 |

## Phases
- Phase 1 — Foundation, bilingual public website, quotation calculator, consultation booking, full CMS, auth, Docker baseline → F-1..F-13. Docs: [phase1/requirement.md](phase1/requirement.md), [phase1/journeys.md](phase1/journeys.md)
- Phase 2 — Client portal → F-14..F-19. Docs: [phase2/requirement.md](phase2/requirement.md), [phase2/journeys.md](phase2/journeys.md)
- Phase 3 — Consultant portal → F-20..F-22
- Phase 4 — CRM, administration, finance, reporting, exports, audit, final deployment docs → F-23..F-27, F-13 final

## UI/UX Rules
- Closely mirror SuccessWay's structure: floating rounded pill navbar, large hero with CTA buttons ("Réserver un appel", "Demander un devis"), animated cards for destinations/services, book-a-call section, pricing cards with installments, conversion CTAs throughout.
- Eduvia palette (light blue, dark blue, orange, white), Montserrat-style modern font, elegant/dynamic/welcoming; high-quality imagery of African students, universities, travel.
- Fully responsive (mobile first-class), fast.
- Persistent compliance disclaimers: no guarantee of visa/admission/scholarship/employment/PR; work permit & PR services handled by authorized professionals where required; prices are assistance fees, not government visa fees or tuition.
- No Google Translate widgets; natural professional FR and EN copy.

## Integrations
- Auth: JWT email/password (works anywhere) + Emergent-managed Google sign-in (works only on Emergent hosting; must degrade gracefully/hide when disabled via env flag).
- Payments: NONE online. Manual payment tracking only; design so an online provider can be added later.
- Email: in-app outbox always; SMTP (Hostinger mailbox) used when SMTP_* env vars set. No Emergent-managed email.
- File storage: local private disk volume on the server (Docker volume), served only through authorized API endpoints. No Emergent object storage (VPS independence).
- Database: MongoDB.

## Edge Cases
- Content missing in EN → fall back to FR with no broken layout (admin sees "missing translation" flag).
- Unpublished/draft content never visible publicly; preview only for authenticated CMS users.
- Deleting a destination referenced by quotes keeps historical quotes intact (soft delete / archive).
- "Request a quote" destinations show no fixed price in the calculator; they produce a quote request instead.
- Do not invent office address, email address, accreditation, partnerships or registration numbers — leave those fields empty/hidden until admin fills them.

## Seed Data
- Fictional demo records only: 1 admin, 1 editor, 2 consultants, 3 clients (student, worker, PR candidate), sample blog posts, FAQs, testimonials (clearly fictional), scholarships/universities as generic informational entries (no claimed partnerships).
- Real business data: brand, slogans, 4 destinations with services, prices above, phone & WhatsApp.
