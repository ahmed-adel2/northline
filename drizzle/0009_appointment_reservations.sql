CREATE TYPE "public"."reservation_status" AS ENUM('pending', 'confirmed', 'declined');--> statement-breakpoint
CREATE TABLE "appointment_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_name" text NOT NULL,
	"phone" text NOT NULL,
	"visit_reason" text DEFAULT 'Consultation' NOT NULL,
	"notes" text,
	"requested_date" date NOT NULL,
	"requested_time" time NOT NULL,
	"status" "reservation_status" DEFAULT 'pending' NOT NULL,
	"appointment_id" uuid,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"decline_reason" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointment_reservations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appointment_reservations" ADD CONSTRAINT "appointment_reservations_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_reservations" ADD CONSTRAINT "appointment_reservations_reviewed_by_staff_members_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointment_reservations_status_date_idx" ON "appointment_reservations" USING btree ("status","requested_date");--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_reservations_appointment_id_idx" ON "appointment_reservations" USING btree ("appointment_id");