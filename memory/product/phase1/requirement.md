# Phase 1 — Foundation, bilingual public website, quote calculator, booking, CMS

Version: phase-1. Context: see ../overview.md (brand, integrations, edge cases, seed data).

## Goal
A visitor can browse a polished, fully bilingual Eduvia site modelled on SuccessWay Mali, get a dynamic quote, book a consultation and contact Eduvia; an admin/editor can change every piece of the public site through a real database-backed CMS with draft/preview/publish per language.

## Functional requirements
### i18n & SEO
- REQ-1 [always] The system shall default every public URL without a language prefix to French (/fr/...).
- REQ-2 [always] The system shall show a "FR | EN" switcher on every public page, auth page and admin/CMS screen.
- REQ-3 [event] When the user switches language, the system shall reload the same page in the chosen language at its localized URL.
- REQ-4 [always] The system shall remember the chosen language across visits (localStorage, and the user profile when logged in).
- REQ-5 [always] The system shall render all UI strings from i18n resource files (no hardcoded interface strings), including the CMS/admin UI.
- REQ-6 [unwanted] If a CMS item has no English value, then the system shall display the French value on the English page.
- REQ-7 [always] The system shall output localized title, meta description and hreflang alternate tags (fr, en, x-default) on every public page.
- REQ-8 [always] The system shall expose /sitemap.xml listing published pages in both languages.

### Public website
- REQ-9 [always] The system shall provide pages: Home, About, Services, Destinations, destination detail, Pricing, Quote, Book consultation, Register, Login, FAQ, Contact, Blog list, blog post, Legal pages (mentions légales, confidentialité, CGV).
- REQ-10 [always] The system shall render the Home page from ordered CMS sections (hero, destinations cards, services, why Eduvia, pricing teaser, testimonials, book-a-call, FAQ teaser, blog teaser, CTA) mirroring SuccessWay's layout.
- REQ-11 [always] The system shall seed destinations Canada, France, Ireland, China with the service lists from the user brief.
- REQ-12 [always] The system shall show France at "350 000 FCFA" and Ireland at "400 000 FCFA" on Pricing.
- REQ-13 [always] The system shall show Canada and China with a "Demander un devis" / "Request a quote" button instead of a price.
- REQ-14 [always] The system shall show the disclaimer that prices are assistance fees, not visa fees or tuition, on Pricing and Quote.
- REQ-15 [always] The system shall show the no-guarantee disclaimer (visa, admission, scholarship, employment, PR) in the footer and on destination pages.
- REQ-16 [always] The system shall label work-permit and PR services as handled by authorized professionals where required.
- REQ-17 [always] The system shall show a floating WhatsApp button linking to wa.me/2250748747678 on every public page.
- REQ-18 [always] The system shall show phone +225 07 89 80 67 02 and WhatsApp +225 07 48 747 678 from CMS settings in header/footer/contact.
- REQ-19 [unwanted] If a contact field (address, email, registration number) is empty in CMS, then the system shall hide that field.
- REQ-20 [always] The system shall list published blog posts filtered by category with pagination.

### Quotation calculator
- REQ-21 [event] When a visitor selects destination, service package and options, the system shall recompute the total live from CMS calculator rules.
- REQ-22 [always] The system shall apply active promotions/discounts (percentage or fixed, with validity dates) to the computed total.
- REQ-23 [always] The system shall display the installment schedule (number and amounts) configured for the chosen package.
- REQ-24 [event] When the visitor submits the quote with name, phone and email, the system shall save a quote with a reference "EDV-Q-YYYY-NNNN" and show it on screen.
- REQ-25 [event] When a quote is submitted, the system shall create a lead record with source "quote".
- REQ-26 [event] When a quote is submitted, the system shall queue a confirmation email in the visitor's language in the outbox.
- REQ-27 [state] While the chosen destination is "on quote", the system shall hide the price total and submit the request as "quote requested".
- REQ-28 [unwanted] If required fields are missing or the phone/email is invalid, then the system shall block submission with inline field errors.

### Consultation booking & contact
- REQ-29 [event] When a visitor picks an available slot and submits name, phone, email, destination interest and channel (in-person / phone / WhatsApp / video), the system shall save the booking and show a confirmation reference.
- REQ-30 [unwanted] If the chosen slot was taken meanwhile, then the system shall reject it with "Ce créneau n'est plus disponible" / "This slot is no longer available".
- REQ-31 [always] The system shall derive available slots from CMS-configured weekly hours, slot length and blocked dates (Africa/Abidjan timezone).
- REQ-32 [event] When a booking or contact message is submitted, the system shall create a lead with source "booking" / "contact".
- REQ-33 [unwanted] If the contact form is submitted repeatedly from the same IP beyond 5/min, then the system shall reject with a rate-limit message.

### Auth & roles
- REQ-34 [event] When a user registers with email and password, the system shall create a client account and log them in.
- REQ-35 [unwanted] If login credentials are wrong, then the system shall show "Identifiants invalides" / "Invalid credentials".
- REQ-36 [optional] Where Google sign-in is enabled by env flag, the system shall offer "Continuer avec Google" via Emergent-managed auth.
- REQ-37 [state] While Google sign-in is disabled, the system shall hide the Google button.
- REQ-38 [always] The system shall enforce roles admin, editor, consultant, client server-side on every protected API.
- REQ-39 [unwanted] If a non-CMS role calls a CMS API, then the system shall return 403.
- REQ-40 [event] When a client logs in in phase 1, the system shall show a placeholder dashboard "Votre espace client arrive bientôt" (interpreted).
- REQ-41 [always] The system shall hash passwords with bcrypt and lock login for 15 minutes after 5 failed attempts (interpreted).

### CMS
- REQ-42 [always] The system shall let admin/editor edit branding: logo, favicon, colour palette, fonts — applied site-wide after publish.
- REQ-43 [always] The system shall let admin/editor edit navigation menus with nested submenus and ordering.
- REQ-44 [always] The system shall let admin/editor add, edit, reorder (drag-and-drop), hide and delete sections on any page.
- REQ-45 [always] The system shall provide section types: hero/banner, rich text, image+text, cards grid, destinations grid, services grid, pricing table, testimonials, FAQ list, CTA, video embed, gallery, blog teaser, book-a-call form, quote calculator.
- REQ-46 [always] The system shall let admin/editor create new pages with a slug per language.
- REQ-47 [always] The system shall let admin/editor create, edit, archive destinations with their services, page sections, hero image and pricing.
- REQ-48 [always] The system shall provide CRUD for services/offers, packages, prices, promotions/discounts, currencies, installment plans and calculator rules.
- REQ-49 [always] The system shall provide CRUD for scholarships, universities, testimonials, blog posts, blog categories, FAQs, legal pages, footer, social links, contact info, SEO metadata.
- REQ-50 [always] The system shall store every content field as separate FR and EN values.
- REQ-51 [always] The system shall keep a draft version and a published version per language for every page and content item.
- REQ-52 [event] When an editor publishes one language, the system shall make only that language's draft live.
- REQ-53 [state] While content is draft-only, the system shall exclude it from public pages and APIs.
- REQ-54 [event] When an editor clicks Preview, the system shall render the draft in the chosen language on the real public layout, visible only to CMS users.
- REQ-55 [always] The system shall provide a media library: upload images/videos/files, list, search, alt text FR/EN, delete; public media only (no private docs).
- REQ-56 [unwanted] If an upload exceeds the size limit (images 10 MB, videos 100 MB) or has a disallowed type, then the system shall reject it with an error message.
- REQ-57 [always] The system shall store media on local disk (Docker volume), not in the database as base64.

### Email outbox & deployment
- REQ-58 [always] The system shall record every outgoing email in an outbox viewable by admin with recipient, language, subject, body and status.
- REQ-59 [optional] Where SMTP_* env vars are set, the system shall send queued emails via SMTP and mark them "sent".
- REQ-60 [unwanted] If SMTP sending fails, then the system shall mark the email "failed" with the error.
- REQ-61 [always] The system shall ship Dockerfiles, docker-compose.yml (frontend, backend, mongo, volumes), .env.example and README with install, seed and backup/restore steps.
- REQ-62 [always] The system shall serve the OpenAPI spec at /api/openapi.json.

## Quality requirements
Q-1  Tag: Public.Speed
     Scale: seconds to Largest Contentful Paint on Home, mobile 4G
     Meter: Lighthouse mobile, 3 runs median
     Must: 4.0  Plan: 2.5
Q-2  Tag: CMS.Persistence
     Scale: % of published edits visible on public site after reload
     Meter: tester edits 10 fields across types, publishes, reloads
     Must: 100  Plan: 100
Q-3  Tag: CMS.DraftIsolation (exposure)
     Scale: draft items reachable by anonymous user via UI or API
     Meter: tester probes public APIs/pages for drafts
     Must: 0  Plan: 0
Q-4  Tag: Security.RBAC (exposure)
     Scale: protected endpoints reachable by wrong role
     Meter: tester calls admin APIs as anonymous and as client
     Must: 0  Plan: 0
Q-5  Tag: i18n.Coverage
     Scale: visible untranslated/hardcoded strings on EN versions of all public + admin screens
     Meter: tester walks every page in EN
     Must: 5  Plan: 0
Q-6  Tag: Quote.Accuracy (money)
     Scale: calculator totals differing from rules (price − discount, installments sum = total)
     Meter: tester checks 5 combinations
     Must: 0  Plan: 0
Q-7  Tag: Booking.DoubleBooking
     Scale: slots booked twice
     Meter: two concurrent submissions on same slot
     Must: 0  Plan: 0
Q-8  Tag: UX.Responsive (broke on my device)
     Scale: layout breaks (overflow, overlapped nav, unreadable text) at 375px and 1440px
     Meter: tester screenshots all public pages
     Must: 0  Plan: 0
Q-9  Tag: Visual.Imagery (cosmetic)
     Scale: stretched, pixelated or off-brand images on public pages
     Meter: human
     Must: 0  Plan: 0
Q-10 Tag: CMS.Usability
     Scale: minutes for a first-time admin to change hero title in EN and publish
     Meter: human
     Must: 5  Plan: 2 (estimate)
