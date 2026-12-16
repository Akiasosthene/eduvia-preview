# Phase 2 — Client portal

Version: phase-2. Context: ../overview.md, and Phase 1 as built (auth with JWT + Google, roles, storage abstraction STORAGE_BACKEND local|emergent, email outbox, quotes, bookings, leads, CMS with FR/EN fields).

## Goal
A student, worker or permanent residence candidate can register, build a profile, pick a destination and service, submit an application through the workflow for their profile type, upload private documents against a checklist, track progress, book appointments, message their consultant, and see their quotes, invoices, payment status and notifications, all in FR or EN.

## Functional requirements
### Registration & profile
- REQ-63 [event] When a visitor registers, the system shall require a profile type of Étudiant/Student, Travailleur/Worker or Candidat RP/PR candidate.
- REQ-64 [always] The system shall let the client edit their personal profile: names, date of birth, nationality, country of residence, phone, WhatsApp, education level, current occupation, preferred language.
- REQ-65 [event] When the client changes preferred language, the system shall save it to their profile and use it for UI, emails, notifications, quotes and invoices.
- REQ-66 [event] When a client registers with an email that already has quote/booking leads, the system shall link those quotes and bookings to the new account (interpreted).
- REQ-67 [unwanted] If the email is already registered, then the system shall show "Cet e-mail est déjà utilisé" / "This email is already in use".
- REQ-68 [event] When a user requests a password reset, the system shall queue a reset email with a single-use link valid for 1 hour (interpreted).

### Workflows (admin-configurable)
- REQ-69 [always] The system shall store application workflows in the database, one or more per profile type, with ordered stages (FR/EN names), required documents (FR/EN names, mandatory flag, accepted types) and form fields.
- REQ-70 [always] The system shall seed three workflows: Student (Profile → Documents → Admission → Visa → Pre-departure → Completed), Worker (Profile → Documents → Eligibility review → Work permit file → Decision → Completed), PR candidate (Profile → Documents → Eligibility review → PR file → Decision → Completed).
- REQ-71 [always] The system shall let admin create, edit, reorder and deactivate workflows, stages, document requirements and form fields from the admin/CMS UI.
- REQ-72 [always] The system shall show the authorized-professional notice on worker and PR workflows.

### Application
- REQ-73 [event] When the client starts an application, the system shall let them choose a published destination and a service/package of that destination.
- REQ-74 [always] The system shall show only workflows that match the client's profile type.
- REQ-75 [event] When the client saves an application, the system shall keep it as "Brouillon"/"Draft" until submitted.
- REQ-76 [event] When the client submits an application, the system shall set status "Soumise"/"Submitted", record the date and assign a reference "EDV-A-YYYY-NNNN".
- REQ-77 [unwanted] If mandatory form fields or mandatory documents are missing, then the system shall block submission and list the missing items.
- REQ-78 [event] When an application is submitted, the system shall auto-assign a consultant by round-robin among active consultants (interpreted).
- REQ-79 [always] The system shall let a client hold several applications (e.g. France and Canada).
- REQ-80 [state] While an application is submitted, the system shall make its form fields read-only for the client unless staff reopen it.

### Dashboard, progress, history, notifications
- REQ-81 [always] The system shall show a dashboard with each application's current stage, a progress bar (% of stages done), next actions, upcoming appointments, unread messages and outstanding payments.
- REQ-82 [always] The system shall show the application history timeline (status changes, document events, messages, payments) with dates in Africa/Abidjan.
- REQ-83 [event] When an application status, document status, message, appointment, quote, invoice or payment changes, the system shall create an in-app notification in the client's language.
- REQ-84 [always] The system shall show the unread notification count in the header bell.
- REQ-85 [event] When a notification is created, the system shall queue an email in the client's language in the outbox.

### Documents
- REQ-86 [always] The system shall show a per-application checklist with status per item: Manquant/Missing, Envoyé/Uploaded, Validé/Approved, Refusé/Rejected (with reason).
- REQ-87 [event] When the client uploads a file to a checklist item, the system shall store it privately via the storage abstraction and set status "Envoyé"/"Uploaded".
- REQ-88 [unwanted] If the file is over 15 MB or not PDF/JPG/PNG/DOCX, then the system shall reject it with an error message.
- REQ-89 [always] The system shall serve private documents only through an authenticated endpoint that checks that the requester is the owner, the assigned consultant or an admin.
- REQ-90 [unwanted] If any other user or an anonymous request asks for a private document, then the system shall return 403/401 without the file content.
- REQ-91 [always] The system shall never expose private documents via public URLs, the media library, or guessable paths.
- REQ-92 [event] When a document is rejected, the system shall let the client upload a replacement and keep earlier versions.

### Appointments & messaging
- REQ-93 [event] When the client books an appointment from the portal, the system shall use the same slot engine as public booking and link it to the client and application.
- REQ-94 [event] When the client cancels or reschedules more than 24 h ahead, the system shall free the old slot (interpreted).
- REQ-95 [unwanted] If the client tries to cancel less than 24 h ahead, then the system shall show "Contactez-nous pour annuler moins de 24 h avant" / "Contact us to cancel less than 24 h before".
- REQ-96 [always] The system shall provide a message thread per application between the client and the assigned consultant, with attachments stored privately.
- REQ-97 [state] While no consultant is assigned, the system shall route messages to an admin inbox.

### Quotes, invoices, payments
- REQ-98 [always] The system shall list the client's quotes with their status: Demandé/Requested, Envoyé/Sent, Accepté/Accepted, Expiré/Expired.
- REQ-99 [event] When the client accepts a sent quote, the system shall set it "Accepté"/"Accepted" and generate an invoice "EDV-F-YYYY-NNNN" with the installment schedule.
- REQ-100 [always] The system shall let the client download each quote and invoice as a PDF in their preferred language with Eduvia branding and the assistance-fee disclaimer.
- REQ-101 [always] The system shall show payment status per invoice: Impayée/Unpaid, Partiellement payée/Partially paid, Payée/Paid, with amounts paid and remaining per installment.
- REQ-102 [always] The system shall show payment instructions (CMS-editable: cash, transfer, Mobile Money) with no online payment.
- REQ-103 [always] The system shall provide minimal staff-side admin screens for Phase 2 testing: view clients/applications, change application stage, approve/reject documents, send a quote, record a manual payment (interpreted; the full consultant portal is Phase 3).

## Quality requirements
Q-11 Tag: Docs.Confidentiality (exposure)
     Scale: private documents retrievable by a non-authorized user or anonymous
     Meter: tester tries other client's doc IDs, anonymous, direct storage paths
     Must: 0  Plan: 0
Q-12 Tag: Data.Isolation (exposure)
     Scale: other clients' applications/messages/invoices visible to a client via UI or API
     Meter: tester as client A probes client B IDs
     Must: 0  Plan: 0
Q-13 Tag: Upload.Reliability (lost my stuff)
     Scale: % of valid uploads (≤15 MB) that are retrievable afterwards
     Meter: 10 uploads across types
     Must: 100  Plan: 100
Q-14 Tag: Invoice.Accuracy (money)
     Scale: invoices where installments ≠ total, or paid + remaining ≠ total
     Meter: tester checks 3 invoices with partial payments
     Must: 0  Plan: 0
Q-15 Tag: PDF.Quality (cosmetic)
     Scale: broken layout, untranslated text, missing logo in quote/invoice PDFs
     Meter: human + tester opens FR and EN PDFs
     Must: 0  Plan: 0
Q-16 Tag: Portal.Usability
     Scale: minutes for a first-time student to submit an application with documents
     Meter: human
     Must: 15  Plan: 8 (estimate)
Q-17 Tag: Portal.Responsive
     Scale: layout breaks at 375px on dashboard, application, documents and messages
     Meter: tester screenshots
     Must: 0  Plan: 0
