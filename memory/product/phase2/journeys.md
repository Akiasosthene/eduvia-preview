# Phase 2 Journeys
Phase 1 journeys JRN-1..28 remain valid except as superseded below.

- JRN-29 — superseded: [JRN-13] — steps: register as Student with email/password, log in. expected: the client dashboard (not the placeholder) shows in the current language with an empty state "Aucune demande pour l'instant" / "No applications yet" and a "Commencer une demande" / "Start an application" button; a wrong password still shows "Identifiants invalides".
- JRN-30 — steps: register with an existing email. expected: "Cet e-mail est déjà utilisé".
- JRN-31 — steps: edit the profile, switch preferred language to EN, log out and back in. expected: the UI is in English, the profile values are kept, the next notification email in the outbox is in English.
- JRN-32 — steps: Student starts an application → France → Essentiel, saves. expected: status Draft and only the Student workflow is offered.
- JRN-33 — steps: submit with a mandatory document missing. expected: blocked with a list of missing items.
- JRN-34 — steps: upload the checklist documents (PDF, JPG), submit. expected: items show "Envoyé", status Submitted, reference EDV-A-YYYY-NNNN, a consultant is assigned, notification + outbox email created.
- JRN-35 — steps: upload a 20 MB file and a .exe. expected: both rejected with an error.
- JRN-36 — steps: as client B (or anonymous), request client A's document URL / ID via the API. expected: 403/401, no file content; the document is not visible in the media library.
- JRN-37 — steps: as client B, call the API for client A's application, messages and invoices. expected: 403/404.
- JRN-38 — steps: staff rejects a document with a reason; the client sees it and uploads a replacement. expected: status Refusé with the reason, then Envoyé; the history shows both versions.
- JRN-39 — steps: staff moves the application to the next stage. expected: client progress bar and timeline update; notification bell count +1.
- JRN-40 — steps: Worker client starts an application → Canada. expected: Worker workflow stages shown with the authorized-professional notice.
- JRN-41 — steps: PR candidate starts an application. expected: PR workflow stages shown with the notice.
- JRN-42 — steps: admin edits the Student workflow (adds a document requirement, renames a stage FR/EN). expected: new applications show the new item and names in both languages.
- JRN-43 — steps: client books an appointment from the portal. expected: appears on the dashboard; slot removed from public booking.
- JRN-44 — steps: cancel an appointment more than 24 h ahead; try one less than 24 h ahead. expected: the first is cancelled and the slot freed; the second shows the "less than 24 h" message.
- JRN-45 — steps: client sends a message with an attachment; the consultant replies. expected: both are visible in the thread; the client gets a notification; the attachment downloads only for participants.
- JRN-46 — steps: staff sends a quote; the client accepts it. expected: quote Accepted, invoice EDV-F-YYYY-NNNN created with installments summing to the total.
- JRN-47 — steps: staff records a partial payment. expected: the client sees "Partiellement payée", paid + remaining = total.
- JRN-48 — steps: download the quote and invoice PDFs in FR and in EN. expected: Eduvia logo, correct language, amounts, disclaimer, no layout breakage.
- JRN-49 — steps: a visitor makes a public quote with email X, then registers with email X. expected: the quote appears in the client's quotes.
- JRN-50 — steps: forgot password. expected: a reset email in the outbox, the link resets the password once; second use rejected.
- JRN-51 — steps: view dashboard, application, documents and messages at 375px. expected: no overflow, usable controls.
