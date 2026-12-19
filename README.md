# Northline Dental Clinic

Northline is a Next.js 16 dental-clinic application built on the DentoRash template. It includes a public clinic website and a Clerk-protected staff clinic system backed by Supabase PostgreSQL and Drizzle ORM.

### Public website

- Home, about, services, team, pricelist, cases, testimonials, patient account, and contact pages
- Responsive clinic header/footer and sticky WhatsApp action
- Public clinic settings for name, address, phone, email, opening hours, pricelist visibility, and loyalty points visibility
- Clerk-backed patient check-in/arrival registration
- Contact-page availability, optional active-dentist preference, and database-backed booking requests; staff review requests in a reservation queue
- Authenticated patient Account with separate request, approved, rejected/cancelled, and past-visit tables (up to ten entries each), opt-in in-app updates (including appointment confirmation, reminder, reschedule, and cancellation notices), and an optional loyalty points balance (no clinical or financial record exposure)

### Staff system

- Dashboard and today's appointment overview
- Patient directory, patient profiles, registration, editing (including active/overdue/inactive status), archival, medical history/allergy alerts, clinical notes (deletion and collapsed older-note lists), consent evidence, and a linked activity timeline
- Appointment calendar and appointment CRUD with overlap checks for assigned doctors and rooms
- Booking and cancellation request queue
- Tasks and follow-ups, including generated invoice/claim, low-stock, and due lab reminders
- FDI tooth chart/odontogram with UUID-linked patients and finding history
- Treatment plans with versioned patient-approval evidence, date-range filtering, CSV export, and ten-plan pages
- Lab orders with search, sent-date timeframe filters, ten-order pages, Excel-compatible CSV export, and editable status corrections
- Invoices with optional treating-doctor attribution, recorded payments, and audited deletion
- Insurance claims and recorded reimbursement receipts
- Inventory with a stock movement ledger
- Owner-only expense ledger
- Practice analytics with separated billed, paid, approved, reimbursed, and recorded-expense totals, doctor commission shares, and CSV export
- QR check-in and date-bounded, minimized, audited arrival export
- Staff management and monthly doctor salary calculations from attributed invoice totals
- Clinic settings
- Audit log infrastructure

## Stack

- Next.js 16.4.6 App Router
- React 19.3
- TypeScript 5
- Tailwind CSS 4.3
- Clerk 7
- Drizzle ORM 0.45
- PostgreSQL/Supabase with `postgres` driver
- Drizzle Kit
- `tsx` for scripts

## Prerequisites

- Node.js compatible with Next.js 16
- pnpm
- A Supabase/PostgreSQL database
- A Clerk application and organization

## Installation

```powershell
pnpm install
```

## Database Setup

Apply existing migrations:

```powershell
pnpm db:migrate
```

Generate migrations after editing `src/db/schema.ts`:

```powershell
pnpm db:generate
pnpm db:migrate
```

Seed the synthetic clinic:

```powershell
pnpm db:seed
```

Remove all demo-flagged rows and demo-only staff:

```powershell
pnpm db:wipe-demo
```

## Clerk Staff Access

`src/lib/auth.ts` requires:

1. a signed-in Clerk user;
2. membership in the configured Northline organization (organization-admin status is not required);
3. an active matching `staff_members` row.

Application roles are:

- `owner`
- `dentist`
- `receptionist`
- `visitor` (read-only access to all staff-app pages and data)

The matching row can already carry `clerk_user_id`, or bind by one matching verified primary email. To grant a Clerk organization member Visitor access, add an active `visitor` row in Staff using the member's verified primary email (or link the Clerk user ID). Active staff without a matching organization/staff record receive `/403`. The linked application role controls permissions; visitors can view all staff-app pages and data but cannot make changes. Northline organization members are not treated as patient-portal users.

## Development

```powershell
pnpm run dev
```

Open `http://localhost:3000`.

Public routes include `/`, `/about`, `/services`, `/team`, `/pricelist`, `/cases`, `/testimonials`, `/account`, `/contact`, `/checkin`, `/sign-in`, and `/sign-up`.

Staff routes start at `/dashboard` and include `/patients`, `/calendar`, `/reservations`, `/tasks`, `/clinical`, `/treatment-plans`, `/labs`, `/invoices`, `/insurance`, `/expenses`, `/inventory`, `/analytics`, `/qr`, `/staff`, and `/settings`.

## Validation

```powershell
pnpm run typecheck
pnpm run lint
pnpm run build
```

For UI work, also verify:

- desktop and 375px layouts;
- public/staff route boundaries;
- loading and empty states;
- permission-denied behavior;
- reduced-motion behavior;
- keyboard focus.

## Demo-to-Real Clinic Checklist

- Replace `clinic_settings` identity and opening hours.
- Replace public copy, team, services, cases, and testimonials.
- Remove every synthetic demo row with `pnpm db:wipe-demo`.
- Add real staff and bind their Clerk user IDs.
- Verify owner/dentist/receptionist permissions and Visitor read-only access.
- Configure real public/pricelist/loyalty availability.
- Configure the real phone, email, address, and WhatsApp number.
- Add real legal copy and privacy/terms routes if required.
- Replace demo media with licensed clinic media.
- Configure and verify production Clerk, Supabase, and hosting credentials.

## Current Limitations

- Booking requests are not instant bookings. The clinic must confirm them in the staff reservation queue; patients may optionally request an active dentist.
- Patient cancellation is a request for staff review and does not change the appointment until approved.
- Appointment confirmation and reminder notices appear only in the opted-in patient's in-app account; push, SMS, email, WhatsApp automation, and background delivery are not implemented.
- Automatic invoice, low-stock, and lab follow-ups are reconciled when staff select **Check automatic follow-ups** on the Tasks page; there is no background scheduler.
- Consent wording must be entered by the clinic. Staff can record checked paper or witnessed in-person signatures; electronic signing and scanned-file uploads are not implemented.
- WhatsApp uses direct links rather than WhatsApp Cloud automation.
- Analytics includes only expenses entered in the owner-only expense ledger. Patient payments are grouped by invoice issue date because payments do not have a separate payment-date ledger; legacy insurance approvals without a recorded date appear as undated in All History.
- Existing inventory is initialized with an opening-balance movement; historical receipts, usage, and adjustments cannot be reconstructed. Procedure-level material costing is not automated.
- Consent signatures are recorded as staff-witnessed evidence only; clinics must supply approved text and retain any paper originals under their own policy.
- Arabic/RTL is structurally deferred.
- PWA/offline operation is not implemented.

## Documentation

- `PRODUCT.md`: product scope and capabilities.
- `DESIGN.md`: visual system and interaction conventions.
- `AGENTS.md`: repository and implementation instructions.
- `README.md`: setup and operations.

