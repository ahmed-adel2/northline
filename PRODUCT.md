# Northline Dental Clinic / DentoRash Product Brief

<!-- impeccable:product-schema 1 -->

## Platform

Web application built with Next.js App Router. It ships as a single deployable clinic template, with a public patient-facing site and a role-gated staff system.

## Product Identity

The application is a DentoRash dental-clinic platform. The current instance is branded **Northline Dental Clinic** and is a synthetic, sellable demo for the dental-clinic template.

- Public site: Northline-branded pages for discovery, trust, services, pricing, cases, team, contact, and patient check-in.
- Staff system: an internal clinic operations product for the receptionist, dentist, and owner roles.
- Tenant model: one clinic deployment, one database, one configuration. The repository is not a runtime multi-tenant router.

## Users

### Public visitors

Prospective and current patients use the public site to understand the clinic, see the team and services, review a published pricelist, view case studies and testimonials, find contact details, and register a QR check-in.

Public users must never receive clinical, financial, staff-only, or appointment-level records. The contact page may expose only free/busy availability slots, without patient or provider details.

### Clinic staff

- **Owner:** full application access, including settings, staff, clinical records, invoices, inventory, insurance, analytics, and patient archival.
- **Dentist:** scheduling, patient records, clinical charting, treatment plans, labs, inventory, tasks, and reporting.
- **Receptionist:** scheduling, patient records, tasks, labs, inventory, invoices, claims-facing workflows, and QR arrivals. Patient archival and clinic settings are owner-only.
- **Visitor:** read-only access to staff-app pages and data, without permission to create, edit, or delete records.

Roles come from the linked `staff_members` row for the signed-in Clerk user. The `/403` route handles denied access.

## Product Purpose

The product connects a clinic's outside presence with its day-to-day operations:

1. Help patients discover and contact the clinic.
2. Surface the clinic's public information, opening hours, services, published prices, team, and cases.
3. Register patient arrivals through Clerk sign-in and QR/check-in flow.
4. Manage patients, appointments, tasks, tooth findings, treatment plans, inventory, lab orders, invoices, insurance claims, staff, settings, and analytics.

The core operating loop is: find or register a patient, book a visit, check in, chart and plan care, issue or update billing, follow up, and review practice performance.

## Implemented Capabilities

### Public clinic website

- `/`: demo-aware home page with service overview, care process, contact action, clinic video, and tooth visualization.
- `/about`: clinic story and presentation.
- `/services`: service overview and pricelist visibility behavior.
- `/team`: staff qualifications and public team content.
- `/pricelist`: public procedure prices; hidden when `clinic_settings.public_pricelist` is false.
- `/cases`: before/after case examples, clearly identified as demo data.
- `/testimonials`: synthetic testimonials and feedback presentation.
- `/account`: authenticated patient account for appointment/request status, visit dates, and opt-in in-app updates. The loyalty points balance is an optional section controlled by the loyalty availability setting; the Account page remains available when that section is off.
- `/contact`: clinic address, phone, email, opening hours, Google Maps link, WhatsApp/call actions, and database-backed appointment requests.
- Sticky public header/footer, WhatsApp contact button, and responsive public layout.
- `/checkin`: Clerk sign-in required; records an arrival and attempts to match it to a patient by email or phone.
- `/sign-in` and `/sign-up`: Clerk-hosted account flows.

The contact page reads clinic opening hours and the next 14 days of appointment availability. A visitor can submit a 30-minute booking request to the database and optionally request an active dentist; it is not confirmed until staff review it in `/reservations`. Staff see the preference and may assign a different active dentist when confirming. Signed-in patients matched through a verified email address or phone number can review up to ten entries each in separate appointment-request, approved-upcoming, rejected/cancelled, and past-visit tables, opt in to in-app updates, and request cancellation of their next future confirmed visit. Past visits include checked-in appointments and appointments whose scheduled time has passed. Staff approve or decline cancellation requests. Opted-in patients receive in-app appointment confirmation, reminder, reschedule, and cancellation notices. The patient hub does not expose clinical notes, diagnoses, invoices, payments, or patient balances. These notices are in-app only; there is no push, SMS, email, or WhatsApp automation.

### Staff system

- `/dashboard`: today's appointments, waiting/in-progress counts, open tasks, active patient count, and due follow-ups.
- `/patients`: searchable patient directory, status filtering, ten-record pages, and Excel-compatible CSV export of all unarchived records matching the selected status and search; registration, detail, edit, archive, allergy/medical-history safety information, clinical notes (including permission-checked deletion and collapsed older-note lists), consent evidence, plan approvals, and a patient timeline.
- `/calendar`: schedule views, appointment creation and editing, status, rooms, doctors, procedures, date filtering, and overlap checks for assigned doctors and rooms.
- `/reservations`: review and confirm/decline public booking requests and approve/decline cancellation requests.
- `/tasks`: task creation, assignment, priorities, due dates, status updates, and patient-linked follow-ups. The permission-checked **Check automatic follow-ups** action reconciles deduplicated reminders for unpaid invoices due within seven days (including linked insurance-claim context), inventory at or below its minimum safety level, and lab orders due or overdue; resolved alerts are completed automatically.
- `/clinical`: FDI tooth chart/odontogram, UUID-linked patients, current tooth findings, and append-only finding history.
- `/treatment-plans`: patient and dentist planning, itemized care stages, adding/editing/deleting stages on existing plans, amounts, status, versioned patient-approval evidence, date-range filtering, CSV export, and ten-plan pages. Stage changes are blocked after approval evidence or recorded payments.
- `/labs`: lab order tracking for partners, work types, tooth, dates, cost, and status; searchable, filterable by sent-date timeframe, exportable to Excel-compatible CSV, and paged at ten orders per view with editable status corrections.
- `/invoices`: draft/issued/partial/paid/overdue invoice data, optional treating-doctor attribution, payment recording, editing, audited deletion, and PDF/print-oriented UI.
- `/insurance`: insurance claim records, submission/approval/rejection states, recorded reimbursement receipts, claim deletion when no reimbursements exist, and readable mobile reimbursement history.
- `/inventory`: stock items, categories, quantities, minimum levels, suppliers, costs, statuses, item editing/deletion actions, signed stock adjustments in the edit form and movement history, and movement records for opening balances, receipts, consumption, and expiry write-offs. Items with movement history cannot be deleted to preserve the audit trail.
- `/expenses`: owner-only entry and review of actual recorded clinic expenses.
- `/analytics`: all/daily/weekly/monthly/yearly practice analytics, billed invoices, patient payments, insurer approvals, reimbursement receipts, recorded expenses, doctor commission shares, patient status, top procedures, and CSV export.
- `/qr`: clinic QR check-in content and a date-bounded, minimized, audited arrival export.
- `/staff`: staff and doctor profiles, roles, specialties, availability, branch assignment, and commission fields.
- `/settings`: clinic identity, opening hours, public pricelist, and loyalty availability.

The route set is not a placeholder: pages are backed by Drizzle queries and many include server actions for mutations.

## Data Model

The database is PostgreSQL/Supabase through Drizzle. Core namespaces currently include:

- Branches and staff
- Patients and patient arrivals
- Appointments, booking reservations, patient notifications, and tasks
- Audit logs
- Invoices
- Expense entries and insurance reimbursement receipts
- Treatment plans
- Inventory items and stock movements
- Lab orders
- Insurance claims
- Tooth findings
- Clinical notes and tooth-finding history
- Versioned consent templates and patient consent evidence
- Immutable treatment-plan approval snapshots
- Clinic settings
- Doctor monthly salaries

Every table enables PostgreSQL RLS. The server-only Postgres pooler role is used by application code, with no client REST access intended. New tables and schema changes must preserve the RLS convention and enable RLS explicitly.

Clinical notes, consent records, consent template versions, tooth-finding history, and treatment-plan approval snapshots use patient/staff relationships and enable RLS. `tooth_findings.patient_id` is a UUID foreign key; the migration translates existing UUID strings and stable `P-###` codes and stops if any value cannot be matched.

Consent templates contain clinic-authored text only. Staff can record that a paper signature was checked or an in-person signature was witnessed, with signer identity, time, staff witness, and the exact template version snapshot. The workflow does not collect an electronic signature or provide legal wording.

## Authentication and Authorization

- Clerk supplies public/patient and staff authentication.
- Clerk middleware protects every route except the explicit public route matcher.
- Staff access requires Northline organization membership (admin role is not required) and a matching active staff row. The linked app staff role controls permissions; visitors have read-only access to all staff-app pages and data.
- `src/lib/auth.ts` resolves `{ userId, name, role, staffId }` and exposes permission checks.
- Owner bypasses module permission checks.
- Patient, appointment, task, clinical, invoice, lab, inventory, settings, staff, and export permissions are centralized in `PERMS`.
- Mutations must call `requirePerm(...)` server-side; UI hiding alone is insufficient.

## Implemented Services

Shipped or directly configured:

- Clerk authentication
- Supabase PostgreSQL
- Drizzle ORM and migrations
- Dynamic clinic settings
- QR/check-in route
- CSV export in analytics and invoice-report UI
- Audit log infrastructure
- Local public media and Next.js image/video assets

## Pricing and Billing Rules

- Numeric invoice amounts are stored as PostgreSQL numeric values and formatted in the clinic's configured currency.
- Published pricing and invoice creation use a consistent 14% VAT rate where VAT applies; invoice VAT remains optional and the selected tax and resulting total are stored on the invoice.
- Analytics separates billed invoice totals, invoice-level patient payments, insurer-approved amounts, recorded insurer reimbursements, and ledger-recorded expenses. Approved claims are not treated as cash received, and no percentage-based expense estimate is used.
- Patient payments have no independent payment-date ledger and are grouped by invoice issue date in analytics. Legacy claims without a recorded approval date are shown as undated in All History.
- Doctor commission shares and monthly salary calculations use each doctor's assigned non-draft invoice totals by invoice issue month; unpaid invoices are included, and the current doctor commission rate is applied.
- Completed appointment counts remain activity data and do not add a second commission amount for work already invoiced. Payments and insurance approvals are collection tracking, not additional commissionable revenue.
- `createInvoice` snapshots a consultation item and issued totals.
- `updateInvoice` recalculates balance against amounts already paid and prevents totals below paid amounts.
- Payment recording increments paid and recalculates balance/status.
- Invoice status choices include draft, issued, partial, paid, overdue, and voided-capable UI data.
- Clinical and public pricelists are separate concepts. No public price is automatically the internal authoritative price.

Future implementation must preserve issued invoice snapshots and prevent silent rewriting of issued totals.

## Demo and Provisioning Behavior

`pnpm db:seed` creates the Northline synthetic clinic and demo rows. `pnpm db:wipe-demo` deletes demo-flagged data and demo-only staff while retaining staff linked to real Clerk accounts.

For a real clinic:

1. Create/update its Supabase database and Clerk organization.
2. Configure environment variables.
3. Apply migrations.
4. Seed only real data or run the demo wipe.
5. Configure clinic settings and public publishing choices.
6. Verify staff-user bindings and permissions.

One-clinic deployment identity comes from configuration, not a runtime tenant router.

## Non-Goals and Deferred Work

- Do not add a runtime tenant router; clinic isolation is deployment/database-level.
- No native iOS, Android, or Huawei application.
- No PWA or offline production guarantee.
- English is the implemented UI; RTL/Arabic is deferred.
- WhatsApp automation requires a real Cloud API integration. The current application provides `wa.me`/contact links and QR behavior.
- Patient updates are in-app only and require the patient to opt in; there is no push, SMS, email, WhatsApp, or background delivery integration.
- Inventory history begins with an opening-balance snapshot for existing stock; prior movements cannot be reconstructed, and procedure-level material costing is not automated.
- The expense ledger records actual entries but is not a full accounting, procurement, or payroll system.
- CRM/loyalty/automation may have public or partial UI concepts, but are not equivalent to production-integrated services.
- There is no full payroll, treasury, electronic signature, patient-file/image upload, or AI assistant implementation unless explicitly added later. Media association remains deferred until a real storage provider is configured.
- Legal copy, real product pricing, production payment terms, and real patient outcome claims have not been provided.

## Product Principles

1. Public trust and staff privacy are separate surfaces with a hard boundary.
2. A staff mutation is authorized in server code, not only hidden by UI.
3. Clinical figures and billing totals must be traceable and never silently rewritten.
4. Demo data is synthetic and must remain labeled in every public context.
5. A clinic can be launched by configuration and database provisioning rather than by forking application code.
6. Preserve English and logical CSS layout so RTL can be introduced structurally later.

