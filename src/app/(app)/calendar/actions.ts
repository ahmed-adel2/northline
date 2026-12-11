"use server";

import { and, eq, gt, lt, ne, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { appointments, getDb, patientNotifications, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { FormState, isDate, isTime, opt, str } from "@/lib/form";
import { fmtDate, fmtTime } from "@/lib/format";

const STATUSES = ["scheduled", "confirmed", "checked-in", "in-progress", "completed", "no-show", "cancelled"] as const;
type Status = (typeof STATUSES)[number];

async function notifyPatient(
  patientId: string,
  appointmentId: string,
  kind: string,
  title: string,
  message: string,
  cancelReminders = false,
) {
  const db = getDb();
  const now = new Date();
  const [patient] = await db.select({
    portalNotificationsEnabled: patients.portalNotificationsEnabled,
  }).from(patients).where(eq(patients.id, patientId)).limit(1);

  if (cancelReminders) {
    await db.update(patientNotifications).set({ cancelledAt: now, updatedAt: now })
      .where(and(
        eq(patientNotifications.appointmentId, appointmentId),
        eq(patientNotifications.kind, "appointment-reminder"),
        gt(patientNotifications.scheduledAt, now),
      ));
  }

  if (patient?.portalNotificationsEnabled) {
    await db.insert(patientNotifications).values({
      patientId,
      appointmentId,
      kind,
      title,
      message,
    }).onConflictDoUpdate({
      target: [patientNotifications.appointmentId, patientNotifications.kind],
      set: {
        title,
        message,
        readAt: null,
        cancelledAt: null,
        updatedAt: now,
      },
    });
  }
}

function read(f: FormData) {
  return {
    patientId: str(f, "patientId"),
    doctorId: opt(f, "doctorId"),
    apptDate: str(f, "apptDate"),
    startTime: str(f, "startTime"),
    endTime: str(f, "endTime"),
    procedure: str(f, "procedure"),
    room: opt(f, "room"),
    notes: opt(f, "notes"),
    amount: String(Math.max(0, Number(str(f, "amount") || 0))),
  };
}

function check(v: ReturnType<typeof read>): string | null {
  if (!v.patientId) return "Choose a patient.";
  if (!isDate(v.apptDate)) return "Choose a valid date.";
  if (!isTime(v.startTime) || !isTime(v.endTime)) return "Enter valid start and end times.";
  if (v.endTime <= v.startTime) return "End time must be after the start time.";
  if (v.procedure.length < 2) return "Enter the procedure or reason for the visit.";
  if (!Number.isFinite(Number(v.amount))) return "Amount is not valid.";
  return null;
}

export async function createAppointment(_: FormState, f: FormData): Promise<FormState> {
  const s = await requirePerm("appointments:write");
  const v = read(f);
  const err = check(v);
  if (err) return { ok: false, error: err };
  const result = await getDb().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`appointment-day:${v.apptDate}`}))`);
    if (v.doctorId) {
      const [doctorClash] = await tx.select({ id: appointments.id }).from(appointments).where(and(
        eq(appointments.apptDate, v.apptDate),
        eq(appointments.doctorId, v.doctorId),
        notInArray(appointments.status, ["cancelled", "no-show"]),
        lt(appointments.startTime, v.endTime),
        gt(appointments.endTime, v.startTime),
      )).limit(1);
      if (doctorClash) return { error: "This doctor already has an appointment that overlaps that time." };
    }

    if (v.room) {
      const [roomClash] = await tx.select({ id: appointments.id }).from(appointments).where(and(
        eq(appointments.apptDate, v.apptDate),
        eq(appointments.room, v.room),
        notInArray(appointments.status, ["cancelled", "no-show"]),
        lt(appointments.startTime, v.endTime),
        gt(appointments.endTime, v.startTime),
      )).limit(1);
      if (roomClash) return { error: "This room already has an appointment that overlaps that time." };
    }

    const [row] = await tx.insert(appointments).values(v).returning();
    return { row };
  });
  if ("error" in result) return { ok: false, error: result.error };
  const row = result.row;
  await logAudit(s, { action: "create", entity: "appointment", entityId: row.id, after: row });
  revalidatePath("/calendar");
  revalidatePath("/contact");
  redirect(`/calendar?d=${v.apptDate}`);
}

export async function updateAppointment(id: string, _: FormState, f: FormData): Promise<FormState> {
  const s = await requirePerm("appointments:write");
  const v = read(f);
  const err = check(v);
  if (err) return { ok: false, error: err };
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`appointment-day:${v.apptDate}`}))`);
    const [before] = await tx.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (!before) return { error: "Appointment not found." };

    if (v.doctorId) {
      const [doctorClash] = await tx.select({ id: appointments.id }).from(appointments).where(and(
        eq(appointments.apptDate, v.apptDate),
        eq(appointments.doctorId, v.doctorId),
        notInArray(appointments.status, ["cancelled", "no-show"]),
        lt(appointments.startTime, v.endTime),
        gt(appointments.endTime, v.startTime),
        ne(appointments.id, id),
      )).limit(1);
      if (doctorClash) return { error: "This doctor already has an appointment that overlaps that time." };
    }

    if (v.room) {
      const [roomClash] = await tx.select({ id: appointments.id }).from(appointments).where(and(
        eq(appointments.apptDate, v.apptDate),
        eq(appointments.room, v.room),
        notInArray(appointments.status, ["cancelled", "no-show"]),
        lt(appointments.startTime, v.endTime),
        gt(appointments.endTime, v.startTime),
        ne(appointments.id, id),
      )).limit(1);
      if (roomClash) return { error: "This room already has an appointment that overlaps that time." };
    }

    const [after] = await tx.update(appointments).set({ ...v, updatedAt: new Date() })
      .where(eq(appointments.id, id)).returning();
    return { before, after };
  });
  if ("error" in result) return { ok: false, error: result.error };
  const { before, after } = result;
  const rescheduled = before.apptDate !== v.apptDate || before.startTime.slice(0, 5) !== v.startTime;
  if (rescheduled) {
    await notifyPatient(
      before.patientId,
      id,
      "appointment-rescheduled",
      "Appointment rescheduled",
      `Your appointment has been moved to ${fmtDate(v.apptDate)} at ${fmtTime(v.startTime)}.`,
      true,
    );
  }
  await logAudit(s, { action: rescheduled ? "reschedule" : "update", entity: "appointment", entityId: id, before, after });
  revalidatePath("/calendar");
  revalidatePath("/contact");
  if (rescheduled) revalidatePath("/loyalty-points");
  redirect(`/calendar?d=${v.apptDate}`);
}

export async function setAppointmentStatus(id: string, status: string) {
  const s = await requirePerm("appointments:write");
  if (!STATUSES.includes(status as Status)) return;
  const db = getDb();
  const [before] = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
  if (!before) return;
  await db.update(appointments).set({ status: status as Status, updatedAt: new Date() }).where(eq(appointments.id, id));
  if (status === "cancelled" && before.status !== "cancelled") {
    await notifyPatient(
      before.patientId,
      id,
      "appointment-cancelled",
      "Appointment cancelled",
      `Your appointment on ${fmtDate(before.apptDate)} at ${fmtTime(before.startTime)} has been cancelled by the clinic. Please contact reception to rebook.`,
      true,
    );
    revalidatePath("/loyalty-points");
  }
  await logAudit(s, { action: `status:${status}`, entity: "appointment", entityId: id, before: { status: before.status }, after: { status } });
  revalidatePath("/calendar");
  revalidatePath("/contact");
  revalidatePath("/dashboard");
}


