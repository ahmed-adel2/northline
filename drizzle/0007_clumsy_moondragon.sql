ALTER TABLE "invoices" ADD COLUMN "doctor_id" uuid;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_doctor_id_staff_members_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
UPDATE "invoices" AS invoice
SET "doctor_id" = appointment."doctor_id"
FROM "appointments" AS appointment
INNER JOIN "staff_members" AS doctor ON appointment."doctor_id" = doctor."id"
WHERE invoice."appointment_id" = appointment."id"
  AND invoice."doctor_id" IS NULL
  AND doctor."role" IN ('dentist', 'owner');