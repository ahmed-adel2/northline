# Northline staff app: feature gap review and delivery plan

**Review date:** 4 December 2026  
**Benchmark:** [Dentolize feature catalogue](https://dentolize.com/our-feature/) and selected feature pages  
**Scope:** `src/app/(app)` staff system and its internal components/data model. Public website content is not counted as a staff feature unless it closes an internal workflow.

## How to read this review

Dentolize's pages describe its own product and are a comparison checklist, not verified requirements for Northline. This review compares those descriptions with the capabilities documented in `PRODUCT.md` and present in the staff routes/schema. “Partial” means Northline has a related workflow but not the complete capability described. “Missing” means no staff route or complete workflow is documented. An integration card or schema field alone does not count as a live feature.

Assignments below are role-based because this repository does not identify individual contributors. Replace role names with people when the team is known.

### Delivery update — 4 December 2026

Phase 1 has been implemented in the application and its migration applied to the configured Supabase database. The workspace now stores medical history and medications, clinical notes, tooth-finding history, clinic-authored consent versions and staff-recorded signature evidence, plan-approval snapshots, and a bounded patient timeline. Patient file/image association is still deferred because no live storage provider is configured.

### Suggested project roles

- **Product / Clinic Owner:** scope, clinic policy, market/legal decisions, acceptance owner.
- **Clinical Lead (Dentist):** chart, patient record, treatment, consent, clinical safety acceptance.
- **Front Desk Lead:** patient intake, calendar, communications, CRM and operational acceptance.
- **Finance Lead (Owner):** invoices, payments, claims, treasury and payroll rules.
- **App Engineer:** Next.js pages/components, server actions and interaction states.
- **Data Engineer:** Drizzle schema/migrations, queries, audit coverage and data integrity.
- **Integration / Security Engineer:** provider integrations, credentials, access controls, operational security and monitoring.

## Capability comparison

| Dentolize area | Northline status | What is already in the app | Gap to plan | Suggested owner |
|---|---|---|---|---|
| Dynamic dashboard | Partial | `/dashboard` shows today's appointments, patient/task counts and due follow-ups. | Add invoice/collection/outstanding and stock KPIs, date filters, useful drill-throughs and doctor breakdowns. Branch comparisons are outside current single-clinic deployment scope. | Product / Clinic Owner + App Engineer + Data Engineer |
| Patient profile | Partial | `/patients/[id]` now includes medical history, allergy/medication safety information, clinical notes, consent evidence, plan approvals and recent visits/findings/labs/invoices. | Add secure image/attachment association after storage is genuinely configured; payment-level detail awaits a financial ledger. | Clinical Lead + App Engineer + Data Engineer |
| Dental chart | Partial | `/clinical` provides an FDI odontogram, UUID patient relationships and append-only finding history. | Add tooth-surface/procedure modelling and media association when its clinical and storage requirements are defined. | Clinical Lead + App Engineer + Data Engineer |
| Patient journey / scheduling | Partial | `/calendar` supports appointment creation/editing, dates, doctors, rooms and status; public contact page can prepare a WhatsApp request. | Online self-booking into live availability, confirmations/reminders, waitlist, cancellation/no-show workflow, recall and aftercare automation. | Front Desk Lead + App Engineer + Integration / Security Engineer |
| Patients | Implemented core | Search/filter, register, detail, edit, archive, safety information, clinical notes, consent evidence, plan approvals and patient timeline. | Attachments and payment-level timeline entries remain gated on storage and ledger decisions; retain stable staff links. | Front Desk Lead + Clinical Lead |
| Clinic management | Partial | Clinic settings, staff and branch entities/assignments exist. | Define which branch/room operations the single-clinic product supports; avoid building multi-branch account behavior until deployment scope changes. | Product / Clinic Owner |
| Dental CRM | Missing | Patient directory and manual follow-up tasks exist; no lead pipeline. | Add pre-patient leads with source, owner, stage, next action and conversion into a patient without re-entry. | Front Desk Lead + App Engineer + Data Engineer |
| WhatsApp bot | Missing | `wa.me` links are available; Cloud API is listed as not integrated. | Choose a provider and implement inbound/outbound messaging, templates, consent/opt-out, delivery status and booking/reminder workflows. | Product / Clinic Owner + Integration / Security Engineer |
| Automation | Partial | Tasks and due follow-ups are manually created/updated. | Add explicit, auditable rules for appointment reminders, recalls, stale lead follow-up and post-visit actions; include retry/error handling. | Front Desk Lead + App Engineer + Integration / Security Engineer |
| Loyalty program | Partial | Patient points and a public loyalty page/settings flag exist. | Add points ledger, earning/redemption rules, adjustments and audit history; validate public claims against actual redemption behavior. | Product / Clinic Owner + Data Engineer + App Engineer |
| Patient feedback | Partial | A public testimonials/feedback presentation exists. | Add post-visit feedback request, private response capture, follow-up handling and review consent; do not turn synthetic testimonials into real claims. | Front Desk Lead + Integration / Security Engineer |
| Finance | Partial | Invoice states, payment recording and analytics revenue/collections exist. | Add expenses and a traceable financial ledger/reconciliation model; remove reliance on estimated expense figures for real reporting. | Finance Lead + Data Engineer + App Engineer |
| Treasury | Missing | No cash drawer, bank account or reconciliation workflow is documented. | Define cash/bank accounts, movements, closing/reconciliation and audit trail before building the UI. | Finance Lead + Data Engineer |
| Online payments | Missing | Payments can be recorded manually; production payment provider is not integrated. | Select a provider/region, create payment links or checkout, verify webhooks/idempotency and reconcile payment to patient/invoice. | Finance Lead + Integration / Security Engineer |
| Quotations | Partial | Itemized treatment plans now support staff-recorded approval with an immutable accepted plan/amount snapshot. | Add patient self-service review/signing only after identity, legal-signature, and delivery requirements are approved; connect approved care to scheduling/invoicing. | Clinical Lead + Finance Lead + App Engineer |
| Insurance management | Partial | Claims have insurer/member, amount, approval/rejection and update workflow. | Add eligibility/coverage verification, patient/co-pay split and insurer workflow integrations where available. | Finance Lead + Integration / Security Engineer |
| ZATCA e-invoicing | Missing; market gate | No e-invoice compliance workflow is documented. | Only proceed if Saudi Arabia is an intended deployment market; first confirm applicable requirements and provider/API approach. | Product / Clinic Owner + Finance Lead + Integration / Security Engineer |
| NPHIES | Missing; market gate | No NPHIES integration is documented. | Only proceed if Saudi Arabia is in scope and after confirming insurer/provider access and required workflows. | Product / Clinic Owner + Finance Lead + Integration / Security Engineer |
| Payroll & commissions | Partial | Staff records include commission rates and doctor monthly salary data exists. | Make calculation inputs traceable, support review/approval and payroll-period records; payment/disbursement is separate from calculation. | Finance Lead + Data Engineer + App Engineer |
| Inventory | Partial | Stock, minimum quantities, suppliers, costs, restocking and linked procedure fields exist. | Implement procedure-to-material recipes and automatically deduct stock on completed clinical procedures; add adjustment/void safeguards and reorder workflow. | Clinical Lead + Finance Lead + Data Engineer |
| Labs | Implemented core | Lab orders track partner, work type, tooth, dates, cost and status. | Consider patient-profile/timeline integration and alerts as part of the broader patient workspace. | Clinical Lead + App Engineer |
| QR codes | Implemented core | QR check-in route and arrival export are documented. | No major catalogue gap identified; maintain privacy and patient-match checks. | Front Desk Lead |
| Consent forms | Partial | Clinic-authored template versions and staff-recorded paper/in-person signature evidence are stored with signer, witness, timestamp and an immutable text snapshot. | Add electronic signatures and secure scanned-file storage only after legal wording, identity, retention and storage-provider decisions. | Clinical Lead + Integration / Security Engineer + Data Engineer |
| Tasks | Implemented core | Tasks support assignment, priority, due date, patient link and status updates. | Connect tasks to approved automation rules and CRM leads; keep manual overrides visible. | Front Desk Lead + App Engineer |
| Mobile app | Partial (responsive web only) | Internal CSS includes mobile layouts. | No native iOS/Android/Huawei app or PWA is in scope today. Decide whether responsive web is sufficient before funding native clients. | Product / Clinic Owner |
| Analytics | Implemented core / partial | Period views, collections/revenue, patient status, top procedures and CSV export exist. | Add verified expense margin, no-show/utilization, lead attribution and doctor breakdowns as their source data becomes reliable. | Finance Lead + Product / Clinic Owner + Data Engineer |
| Quick reports | Partial | Analytics and invoice CSV exports exist. | Add focused operational report presets (daily close, no-shows, outstanding balances, stock alerts) with permission checks and bounded queries. | Finance Lead + Front Desk Lead + App Engineer |
| Patient map | Missing | Patient address is captured, but no geographic view is documented. | Defer until there is a validated use case; if approved, aggregate/geocode safely and gate access because location is sensitive. | Product / Clinic Owner + Integration / Security Engineer |
| Team management | Partial | `/staff` manages staff/doctor details, roles, availability, branch and commission fields. | Add permission-group administration only if needed; currently permissions are code-defined, not user-configurable groups. | Product / Clinic Owner + App Engineer + Integration / Security Engineer |
| Security | Partial / platform-dependent | Clerk auth, staff linkage, role checks, RLS convention and audit helper exist. | Verify provider encryption/backup posture, close audit coverage gaps, define retention/export/access review and incident procedure. Do not claim controls until verified. | Integration / Security Engineer + Product / Clinic Owner |
| Integrations | Not implemented beyond core platform dependencies | Clerk and the database are live dependencies; external provider integrations are not shipped. | Consider a provider only when a specific workflow is approved and can be implemented with real credentials. | Integration / Security Engineer |
| Settings | Partial | Clinic identity, opening hours, public pricelist and loyalty availability exist. | Add validated settings for new modules only when those workflows are implemented. | Product / Clinic Owner + App Engineer |
| Logs | Partial | Audit log infrastructure/helper exists; no dedicated staff log route is listed. | Add searchable audit viewer with actor, entity, timestamp and before/after details; ensure sensitive values are redacted and access is permission-gated. | Integration / Security Engineer + App Engineer + Data Engineer |

## Recommended delivery order

Work is split into vertical slices so each phase yields an end-to-end staff workflow. Phase 0 includes discovery decisions and schema/design review; no provider should be selected by implementation convenience alone.

### Phase 0 — Scope and data foundations

**Lead:** Product / Clinic Owner  
**Contributors:** Clinical Lead, Front Desk Lead, Finance Lead, Data Engineer, Integration / Security Engineer

- Confirm target markets: Northline is currently a single-clinic deployment with Egypt/Cairo defaults; decide whether ZATCA/NPHIES are actual needs.
- Confirm whether patient self-booking, WhatsApp automation, online payment and a native mobile app are in product scope.
- Define clinical record fields, consent retention, financial source-of-truth and role permissions before schema changes.
- Audit existing RLS, permission checks, audit calls and provider backup/encryption settings.

**Exit:** written decisions for market scope, integrations, patient record, consent, financial ledger and access policy.

### Phase 1 — Complete the clinical patient workspace

**Lead:** Clinical Lead  
**Delivery:** App Engineer + Data Engineer

- [x] Patient medical history/allergies and prominent safety information.
- [x] Clinical notes and append-only tooth-finding history; image/media association remains gated on a live storage provider.
- [x] Clinic-authored, versioned consent templates and staff-recorded paper/in-person signature evidence. The app supplies no legal wording and does not collect e-signatures.
- [x] Bounded patient timeline linking visits, findings, plan approvals, labs and invoices. Individual payment events remain deferred until a payment ledger exists.
- [x] Staff-recorded treatment-plan review/approval with an immutable snapshot of the accepted plan version and amount.

**Depends on:** Phase 0 data and retention decisions.  
**Exit:** staff can prepare and review the patient's record, document clinical notes, preserve chart changes, record witnessed consent evidence, and capture an immutable plan-approval version. Patient e-signatures and attached media are not represented as shipped.

### Phase 2 — Scheduling, communications and CRM

**Lead:** Front Desk Lead  
**Delivery:** App Engineer + Integration / Security Engineer + Data Engineer

- Online request/booking flow backed by real calendar availability.
- Confirmations, reminders, cancellations and reschedule links.
- No-show/waitlist/recall workflows and generated tasks.
- Lead intake pipeline with source, owner, stage, next action and patient conversion.
- WhatsApp integration only after provider, templates, opt-out and message ownership are agreed.
- Post-visit feedback request and response handling.

**Depends on:** reliable patient identity, calendar rules and Phase 0 provider decision.  
**Exit:** an enquiry or booking can be followed from first contact through visit and follow-up with delivery/error history.

### Phase 3 — Financial controls and claims

**Lead:** Finance Lead  
**Delivery:** Data Engineer + Integration / Security Engineer + App Engineer

- Expense ledger, cash/bank accounts and reconciliation.
- Payment provider links/webhooks with idempotent invoice allocation.
- Quote acceptance to treatment/invoice flow and patient/co-pay split.
- Insurance eligibility and claim updates, starting with a manually reviewable workflow.
- Doctor commission/salary period calculation with approvals and audit history.
- Replace estimated analytics expenses with sourced financial data.

**Depends on:** financial source-of-truth and market/provider decisions.  
**Exit:** invoice, payment, refund/adjustment, expense and claim totals reconcile to auditable source records.

### Phase 4 — Inventory and operational reporting

**Lead:** Clinical Lead + Finance Lead  
**Delivery:** Data Engineer + App Engineer

- Procedure-to-material recipes and deduction on completed procedures.
- Reversals/voids, stock adjustments, low-stock tasks and supplier restocking trail.
- Quick reports for daily close, attendance/no-shows, balances, stock and operational workload.
- Dashboard totals linked to their underlying records.

**Depends on:** completion semantics for procedures and verified invoice/payment data.  
**Exit:** stock and dashboard/report totals can be traced to the clinical or financial event that changed them.

### Phase 5 — Security operations and platform decisions

**Lead:** Integration / Security Engineer  
**Decision owner:** Product / Clinic Owner

- Dedicated audit log viewer and coverage review.
- Verify hosting/database encryption, backup/restore procedure, monitoring and retention.
- Add an external service only when its workflow, ownership and operational support are approved.
- Decide whether responsive web is sufficient; native app/PWA/offline work stays deferred until justified.
- Evaluate patient map only with a concrete use case and privacy design.
- Start ZATCA/NPHIES only if Saudi market scope is confirmed and requirements are reviewed.

**Exit:** operational controls and market-specific capabilities have named owners, verified behavior and honest product claims.

## Delivery rules for every phase

- Follow `AGENTS.md`: Next.js 16 local docs before framework changes, Drizzle migration workflow for schema work, and no new dependencies without approval.
- Keep all patient/staff/financial data behind staff authorization and server-side Drizzle access; add `requirePerm(...)` to every mutation and RLS to every new table.
- Audit sensitive mutations and revalidate affected routes. Preserve issued invoice snapshots and demo-data cleanup behavior.
- Add measurable acceptance criteria and seed/demo examples before implementation begins; keep demo records explicitly synthetic.
- For UI changes, use the existing Operate design system, check desktop and 375px, and cover empty/error/denied/loading states.

## Benchmark references

- [All Dentolize feature areas and differentiators](https://dentolize.com/our-feature/)
- [Patient profile](https://dentolize.com/patient-profile/), [patient journey](https://dentolize.com/patient-journey/), [CRM](https://dentolize.com/crm/) and [WhatsApp bot](https://dentolize.com/whatsapp-bot/)
- [Dynamic dashboard](https://dentolize.com/dynamic-dashboard/) and [insurance management](https://dentolize.com/insurance-management/)

