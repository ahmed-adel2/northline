"use server";

import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, appointments, patientNotifications, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import type { FormState } from "@/lib/form";
import { getCurrentPatientAccount } from "@/lib/patient-account";
import { clinicDateTimeToDate, currentClinicTime, fmtDate, fmtTime, todayISO } from "@/lib/format";

export async function setPortalNotificationsEnabled(_: FormState, formData: FormData): Promise<FormState> {
  const value = formData.get("enabled");
  if (value !== "true" && value !== "false") {
    return { ok: false, error: "Choose whether to receive in-app appointment updates." };
  }

  const account = await getCurrentPatientAccount();
  if (!account.signedIn || !account.patient) {
    return { ok: false, error: "Sign in with the account linked to your patient record to change this preference." };
  }

  const enabled = value === "true";
  const now = new Date();
  const today = todayISO();
  const clinicTime = currentClinicTime();
  const patientId = account.patient.id;
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [patient] = await tx.update(patients).set({
      portalNotificationsEnabled: enabled,
      updatedAt: now,
    }).where(eq(patients.id, patientId)).returning({
      id: patients.id,
      portalNotificationsEnabled: patients.portalNotificationsEnabled,
    });

    if (!patient) return null;

    if (!enabled) {
      await tx.update(patientNotifications).set({
        cancelledAt: now,
        updatedAt: now,
      }).where(and(
        eq(patientNotifications.patientId, patient.id),
        eq(patientNotifications.kind, "appointment-reminder"),
        gt(patientNotifications.scheduledAt, now),
      ));
      return patient;
    }

    const upcoming = await tx.select({
      id: appointments.id,
      date: appointments.apptDate,
      time: appointments.startTime,
    }).from(appointments).where(and(
      eq(appointments.patientId, patient.id),
      eq(appointments.status, "confirmed"),
      or(
        gt(appointments.apptDate, today),
        and(eq(appointments.apptDate, today), gt(appointments.startTime, clinicTime)),
      ),
    ));
    const existing = await tx.select({
      id: patientNotifications.id,
      appointmentId: patientNotifications.appointmentId,
      scheduledAt: patientNotifications.scheduledAt,
      cancelledAt: patientNotifications.cancelledAt,
    }).from(patientNotifications).where(and(
      eq(patientNotifications.patientId, patient.id),
      eq(patientNotifications.kind, "appointment-reminder"),
    ));
    const reminders = new Map(existing
      .filter((notification) => notification.appointmentId)
      .map((notification) => [notification.appointmentId!, notification]));

    for (const appointment of upcoming) {
      const appointmentDateTime = clinicDateTimeToDate(appointment.date, appointment.time);
      const scheduledAt = new Date(appointmentDateTime.getTime() - 24 * 60 * 60 * 1000);
      if (scheduledAt.getTime() <= now.getTime()) continue;
      const prior = reminders.get(appointment.id);
      if (prior?.cancelledAt) {
        await tx.update(patientNotifications).set({
          scheduledAt,
          cancelledAt: null,
          readAt: null,
          updatedAt: now,
        }).where(eq(patientNotifications.id, prior.id));
      } else if (!prior) {
        await tx.insert(patientNotifications).values({
          patientId: patient.id,
          appointmentId: appointment.id,
          kind: "appointment-reminder",
          title: "Appointment reminder",
          message: `Your appointment is scheduled for ${fmtDate(appointment.date)} at ${fmtTime(appointment.time)}.`,
          scheduledAt,
        }).onConflictDoNothing();
      }
    }
    return patient;
  });

  if (!updated) return { ok: false, error: "Your notification preference could not be saved." };
  await logAudit(
    { userId: account.userId, name: account.patient.fullName, role: "patient" },
    {
      action: "update_in_app_notification_preference",
      entity: "patient",
      entityId: account.patient.id,
      before: { portalNotificationsEnabled: account.patient.portalNotificationsEnabled },
      after: { portalNotificationsEnabled: updated.portalNotificationsEnabled },
    },
  );
  revalidatePath("/account");
  revalidatePath("/contact");
  return { ok: true };
}

export async function markPatientNotificationRead(_: FormState, formData: FormData): Promise<FormState> {
  const notificationId = String(formData.get("notificationId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
    return { ok: false, error: "Select a valid in-app update." };
  }

  const account = await getCurrentPatientAccount();
  if (!account.signedIn || !account.patient) {
    return { ok: false, error: "Sign in to view your in-app updates." };
  }

  await getDb().update(patientNotifications).set({
    readAt: new Date(),
    updatedAt: new Date(),
  }).where(and(
    eq(patientNotifications.id, notificationId),
    eq(patientNotifications.patientId, account.patient.id),
    isNull(patientNotifications.cancelledAt),
    or(isNull(patientNotifications.scheduledAt), lte(patientNotifications.scheduledAt, new Date())),
  ));
  revalidatePath("/account");
  return { ok: true };
}
