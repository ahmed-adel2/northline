"use server";

import { and, eq, gt, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { appointmentReservations, appointments, getDb, patientNotifications, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { FormState, str } from "@/lib/form";
import { fmtDate, fmtTime } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function declineAppointmentReservation(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePerm("reservations:manage");
  const reservationId = str(formData, "reservationId");
  const reason = str(formData, "reason").slice(0, 300);
  if (!UUID.test(reservationId)) return { ok: false, error: "Select a valid request." };

  const result = await getDb().transaction(async (tx) => {
    const [reservation] = await tx.select().from(appointmentReservations)
      .where(eq(appointmentReservations.id, reservationId)).for("update").limit(1);
    if (!reservation || reservation.status !== "pending") {
      return { error: "This request is no longer awaiting review." };
    }

    const [updated] = await tx.update(appointmentReservations).set({
      status: "declined",
      declineReason: reason || null,
      reviewedBy: session.staffId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(appointmentReservations.id, reservationId)).returning();

    if (reservation.patientId) {
      const [patient] = await tx.select({
        portalNotificationsEnabled: patients.portalNotificationsEnabled,
      }).from(patients).where(eq(patients.id, reservation.patientId)).limit(1);
      if (patient?.portalNotificationsEnabled) {
        await tx.insert(patientNotifications).values({
          patientId: reservation.patientId,
          kind: "appointment-declined",
          title: "Appointment request update",
          message: `The clinic could not confirm your request for ${fmtDate(reservation.requestedDate)} at ${fmtTime(reservation.requestedTime)}. Please contact reception to choose another time.`,
        });
      }
    }
    return { reservation: updated };
  });

  if ("error" in result) return { ok: false, error: result.error };
  await logAudit(session, {
    action: "decline_public_reservation",
    entity: "appointment_reservation",
    entityId: reservationId,
    after: { status: result.reservation.status, declineReason: result.reservation.declineReason },
  });
  revalidatePath("/reservations");
  revalidatePath("/contact");
  revalidatePath("/account");
  return { ok: true };
}

export async function resolveCancellationRequest(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePerm("reservations:manage");
  const appointmentId = str(formData, "appointmentId");
  const resolution = str(formData, "resolution");
  if (!UUID.test(appointmentId)) return { ok: false, error: "Select a valid visit." };
  if (resolution !== "approve" && resolution !== "decline") {
    return { ok: false, error: "Choose whether to approve or decline the request." };
  }

  const result = await getDb().transaction(async (tx) => {
    const [appointment] = await tx.select().from(appointments)
      .where(eq(appointments.id, appointmentId)).for("update").limit(1);
    if (
      !appointment ||
      appointment.status !== "confirmed" ||
      !appointment.cancellationRequestedAt
    ) {
      return { error: "This cancellation request is no longer awaiting review." };
    }

    const nextStatus = resolution === "approve" ? "cancelled" : "confirmed";
    const [updated] = await tx.update(appointments).set({
      status: nextStatus,
      cancellationRequestedAt: null,
      updatedAt: new Date(),
    }).where(and(
      eq(appointments.id, appointmentId),
      isNotNull(appointments.cancellationRequestedAt),
    )).returning();
    if (!updated) return { error: "This cancellation request was updated by another staff member." };

    const now = new Date();
    if (resolution === "approve") {
      await tx.update(patientNotifications).set({
        cancelledAt: now,
        updatedAt: now,
      }).where(and(
        eq(patientNotifications.appointmentId, appointmentId),
        eq(patientNotifications.kind, "appointment-reminder"),
        gt(patientNotifications.scheduledAt, now),
      ));
    }

    const [patient] = await tx.select({
      fullName: patients.fullName,
      portalNotificationsEnabled: patients.portalNotificationsEnabled,
    }).from(patients).where(eq(patients.id, appointment.patientId)).limit(1);
    if (patient?.portalNotificationsEnabled) {
      const kind = resolution === "approve" ? "appointment-cancelled" : "cancellation-declined";
      const title = resolution === "approve" ? "Appointment cancelled" : "Cancellation request update";
      const message = resolution === "approve"
        ? `Your appointment on ${fmtDate(appointment.apptDate)} at ${fmtTime(appointment.startTime)} has been cancelled.`
        : `The clinic could not cancel your appointment on ${fmtDate(appointment.apptDate)} at ${fmtTime(appointment.startTime)}. Please contact reception.`;
      await tx.insert(patientNotifications).values({
        patientId: appointment.patientId,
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
    return { before: appointment, after: updated };
  });

  if ("error" in result) return { ok: false, error: result.error };
  await logAudit(session, {
    action: resolution === "approve" ? "approve_cancellation" : "decline_cancellation",
    entity: "appointment",
    entityId: appointmentId,
    before: { status: result.before.status, cancellationRequestedAt: result.before.cancellationRequestedAt },
    after: { status: result.after.status, cancellationRequestedAt: result.after.cancellationRequestedAt },
  });
  revalidatePath("/reservations");
  revalidatePath("/calendar");
  revalidatePath("/contact");
  revalidatePath("/dashboard");
  revalidatePath("/account");
  return { ok: true };
}
