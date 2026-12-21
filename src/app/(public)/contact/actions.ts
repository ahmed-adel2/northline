"use server";

import { and, asc, eq, gt, gte, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, appointmentReservations, appointments, clinicSettings, patientNotifications, patients, staffMembers } from "@/db";
import { logAudit } from "@/lib/audit";
import { isDate, isTime, str, type FormState } from "@/lib/form";
import { addDays, clinicDateTimeToDate, currentClinicTime, fmtDate, fmtTime, normalizeLocalPhone, todayISO } from "@/lib/format";
import { requirePerm } from "@/lib/auth";
import { DEFAULT_OPENING_HOURS, type OpeningHour } from "@/lib/public-clinic-settings";
import { getCurrentPatientAccount } from "@/lib/patient-account";

const SLOT_MINUTES = 30;
const TIME_ZONE = process.env.NEXT_PUBLIC_CLINIC_TZ || "Africa/Cairo";

function clinicToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

function minuteOfDay(value: string) {
  if (!isTime(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function getOpeningHours(value: unknown): OpeningHour[] {
  return Array.isArray(value) && value.length === 7
    ? value as OpeningHour[]
    : DEFAULT_OPENING_HOURS;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createAppointmentReservation(formData: FormData): Promise<FormState> {
  const patientName = str(formData, "name");
  const phone = normalizeLocalPhone(str(formData, "phone"));
  const visitReason = str(formData, "visitReason") || "Consultation";
  const requestedDate = str(formData, "requestedDate");
  const requestedTime = str(formData, "requestedTime");
  const notes = str(formData, "notes");
  const preferredDoctorId = str(formData, "preferredDoctorId") || null;

  if (patientName.length < 2 || patientName.length > 100) return { ok: false, error: "Enter your name using 2 to 100 characters." };
  if (phone.replace(/\D/g, "").length < 7 || phone.length > 30) return { ok: false, error: "Enter a valid phone or WhatsApp number." };
  if (!isDate(requestedDate) || !isTime(requestedTime)) return { ok: false, error: "Choose a valid appointment date and time." };
  if (visitReason.length > 120 || notes.length > 1000) return { ok: false, error: "Please shorten your visit reason or notes." };
  if (preferredDoctorId && !UUID.test(preferredDoctorId)) return { ok: false, error: "Choose a valid dentist." };

  const today = clinicToday();
  const lastDate = addDays(today, 13);
  if (requestedDate < today || requestedDate > lastDate) return { ok: false, error: "That date is no longer available. Refresh the page and choose another time." };

  const db = getDb();
  const account = await getCurrentPatientAccount();
  const [settings] = await db.select({ openingHours: clinicSettings.openingHours }).from(clinicSettings).limit(1);
  const day = new Date(`${requestedDate}T12:00:00Z`).getUTCDay();
  const hours = getOpeningHours(settings?.openingHours).find((item) => item.day === ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day]);
  const openMinute = hours?.open ? minuteOfDay(hours.from) : null;
  const closeMinute = hours?.open ? minuteOfDay(hours.to) : null;
  const requestedMinute = minuteOfDay(requestedTime);

  if (openMinute === null || closeMinute === null || requestedMinute === null || requestedMinute < openMinute || requestedMinute + SLOT_MINUTES > closeMinute || (requestedMinute - openMinute) % SLOT_MINUTES !== 0) {
    return { ok: false, error: "Choose one of the clinic’s available 30-minute times." };
  }
  if (requestedDate === today) {
    const now = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
    const [hour, minute] = now.split(":").map(Number);
    if (requestedMinute < hour * 60 + minute) return { ok: false, error: "That time has already passed. Refresh the page to see current availability." };
  }

  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`appointment-day:${requestedDate}`}))`);
    if (preferredDoctorId) {
      const [doctor] = await tx.select({ id: staffMembers.id }).from(staffMembers).where(and(
        eq(staffMembers.id, preferredDoctorId),
        eq(staffMembers.role, "dentist"),
        eq(staffMembers.active, true),
      )).limit(1);
      if (!doctor) return { error: "That dentist is no longer available. Refresh and choose another." };
    }
    const requestedMinute = minuteOfDay(requestedTime);
    if (requestedMinute === null) return null;
    const endMinute = requestedMinute + SLOT_MINUTES;
    const requestedEndTime = `${String(Math.floor(endMinute / 60)).padStart(2, "0")}:${String(endMinute % 60).padStart(2, "0")}`;
    const [appointmentConflict] = await tx.select({ id: appointments.id }).from(appointments).where(and(
      eq(appointments.apptDate, requestedDate),
      notInArray(appointments.status, ["cancelled", "no-show"]),
      lt(appointments.startTime, requestedEndTime),
      gt(appointments.endTime, requestedTime),
    )).limit(1);
    const [requestConflict] = await tx.select({ id: appointmentReservations.id }).from(appointmentReservations).where(and(
      eq(appointmentReservations.requestedDate, requestedDate),
      eq(appointmentReservations.status, "pending"),
      lt(appointmentReservations.requestedTime, requestedEndTime),
      gte(appointmentReservations.requestedTime, requestedTime),
    )).limit(1);
    if (appointmentConflict || requestConflict) return null;
    const [reservation] = await tx.insert(appointmentReservations).values({
      patientName,
      phone,
      visitReason,
      notes: notes || null,
      requestedDate,
      requestedTime,
      patientId: account.patient?.id ?? null,
      preferredDoctorId,
    }).returning({ id: appointmentReservations.id });
    if (account.patient?.portalNotificationsEnabled) {
      await tx.insert(patientNotifications).values({
        patientId: account.patient.id,
        kind: "appointment-request",
        title: "Appointment request received",
        message: `Your request for ${fmtDate(requestedDate)} at ${fmtTime(requestedTime)} is waiting for clinic confirmation.`,
      });
    }
    return reservation;
  });

  if (!created) return { ok: false, error: "That time was just requested or booked. Refresh availability and choose another time." };
  if ("error" in created) return { ok: false, error: created.error };
  revalidatePath("/contact");
  revalidatePath("/reservations");
  revalidatePath("/account");
  return { ok: true };
}

export async function confirmAppointmentReservation(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("reservations:manage");
  const reservationId = str(formData, "reservationId");
  const doctorId = str(formData, "doctorId") || null;
  const room = str(formData, "room") || null;
  const amount = Number(str(formData, "amount") || "0");
  if (!UUID.test(reservationId)) return { ok: false, error: "Select a valid reservation." };
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) return { ok: false, error: "Enter a valid appointment amount." };
  if (doctorId && !UUID.test(doctorId)) return { ok: false, error: "Select a valid dentist." };
  if (room && room.length > 60) return { ok: false, error: "Room name must be 60 characters or fewer." };

  const result = await getDb().transaction(async (tx) => {
    const [reservation] = await tx.select().from(appointmentReservations)
      .where(eq(appointmentReservations.id, reservationId)).for("update").limit(1);
    if (!reservation || reservation.status !== "pending") return { error: "This request is no longer awaiting review." };
    if (doctorId) {
      const [doctor] = await tx.select({ id: staffMembers.id }).from(staffMembers).where(and(
        eq(staffMembers.id, doctorId),
        eq(staffMembers.role, "dentist"),
        eq(staffMembers.active, true),
      )).limit(1);
      if (!doctor) return { error: "Select an active dentist." };
    }

    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`appointment-day:${reservation.requestedDate}`}))`);
    const startTime = reservation.requestedTime.slice(0, 5);
    const startMinute = minuteOfDay(startTime);
    if (startMinute === null) return { error: "The requested time is invalid." };
    const endMinute = startMinute + SLOT_MINUTES;
    const endTime = `${String(Math.floor(endMinute / 60)).padStart(2, "0")}:${String(endMinute % 60).padStart(2, "0")}`;
    const resourceConditions = [
      ...(doctorId ? [eq(appointments.doctorId, doctorId)] : []),
      ...(room ? [eq(appointments.room, room)] : []),
    ];
    const sameResource = resourceConditions.length ? or(...resourceConditions) : sql`true`;
    const [conflict] = await tx.select({ id: appointments.id }).from(appointments).where(and(
      eq(appointments.apptDate, reservation.requestedDate),
      notInArray(appointments.status, ["cancelled", "no-show"]),
      lt(appointments.startTime, endTime),
      gt(appointments.endTime, startTime),
      sameResource,
    )).limit(1);
    if (conflict) return { error: "This time has already been booked. Contact the patient to offer another time." };

    const [conflictingRequest] = await tx.select({ id: appointmentReservations.id })
      .from(appointmentReservations).where(and(
        eq(appointmentReservations.requestedDate, reservation.requestedDate),
        eq(appointmentReservations.status, "pending"),
        lt(appointmentReservations.requestedTime, endTime),
        gte(appointmentReservations.requestedTime, startTime),
        ne(appointmentReservations.id, reservation.id),
      )).limit(1);
    if (conflictingRequest) return { error: "Another pending request overlaps this time. Review it before confirming." };

    let resolvedPatient = reservation.patientId
      ? (await tx.select({
          id: patients.id,
          patientNo: patients.patientNo,
          portalNotificationsEnabled: patients.portalNotificationsEnabled,
        }).from(patients).where(and(
          isNull(patients.archivedAt),
          eq(patients.id, reservation.patientId),
        )).limit(1))[0]
      : undefined;
    if (!resolvedPatient) {
      const normalizedReservationPhone = normalizeLocalPhone(reservation.phone);
      const phoneMatches = await tx.select({
        id: patients.id,
        patientNo: patients.patientNo,
        portalNotificationsEnabled: patients.portalNotificationsEnabled,
      }).from(patients).where(and(
        isNull(patients.archivedAt),
        sql`CASE
          WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '00201%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) >= 13
            THEN '0' || substring(regexp_replace(${patients.phone}, '[^0-9]', '', 'g') from 5)
          WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '201%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) = 12
            THEN '0' || substring(regexp_replace(${patients.phone}, '[^0-9]', '', 'g') from 3)
          WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '1%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) = 10
            THEN '0' || regexp_replace(${patients.phone}, '[^0-9]', '', 'g')
          ELSE regexp_replace(${patients.phone}, '[^0-9]', '', 'g')
        END = ${normalizedReservationPhone}`,
      )).limit(2);
      if (phoneMatches.length > 1) return { error: "More than one patient record matches this phone. Resolve the duplicate before confirming." };
      resolvedPatient = phoneMatches[0];
    }
    if (!resolvedPatient) {
      const [createdPatient] = await tx.insert(patients).values({
        fullName: reservation.patientName,
        phone: normalizeLocalPhone(reservation.phone),
        status: "active",
        isDemo: false,
      }).returning({
        id: patients.id,
        patientNo: patients.patientNo,
        portalNotificationsEnabled: patients.portalNotificationsEnabled,
      });
      resolvedPatient = createdPatient;
    }
    if (!resolvedPatient) return { error: "Could not create or match a patient record." };

    const [appointment] = await tx.insert(appointments).values({
      patientId: resolvedPatient.id,
      doctorId,
      apptDate: reservation.requestedDate,
      startTime,
      endTime,
      procedure: reservation.visitReason,
      room,
      status: "confirmed",
      notes: reservation.notes,
      amount: amount.toFixed(2),
    }).returning({ id: appointments.id });
    const [updated] = await tx.update(appointmentReservations).set({
      status: "confirmed",
      appointmentId: appointment.id,
      patientId: resolvedPatient.id,
      reviewedBy: session.staffId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(appointmentReservations.id, reservation.id)).returning();
    if (resolvedPatient.portalNotificationsEnabled) {
      const appointmentDateTime = clinicDateTimeToDate(reservation.requestedDate, startTime);
      const reminderAt = new Date(appointmentDateTime.getTime() - 24 * 60 * 60 * 1000);
      const notices: (typeof patientNotifications.$inferInsert)[] = [{
        patientId: resolvedPatient.id,
        appointmentId: appointment.id,
        kind: "appointment-confirmed",
        title: "Appointment confirmed",
        message: `Your appointment is confirmed for ${fmtDate(reservation.requestedDate)} at ${fmtTime(startTime)}.`,
      }];
      if (reminderAt.getTime() > Date.now()) {
        notices.push({
          patientId: resolvedPatient.id,
          appointmentId: appointment.id,
          kind: "appointment-reminder",
          title: "Appointment reminder",
          message: `Your appointment is scheduled for ${fmtDate(reservation.requestedDate)} at ${fmtTime(startTime)}.`,
          scheduledAt: reminderAt,
        });
      }
      await tx.insert(patientNotifications).values(notices);
    }
    return { reservation: updated, appointmentId: appointment.id, patientNo: resolvedPatient.patientNo };
  });

  if ("error" in result) return { ok: false, error: result.error };
  await logAudit(session, {
    action: "confirm_public_reservation",
    entity: "appointment_reservation",
    entityId: reservationId,
    after: { appointmentId: result.appointmentId, patientNo: result.patientNo },
  });
  revalidatePath("/reservations");
  revalidatePath("/calendar");
  revalidatePath("/contact");
  revalidatePath("/patients");
  revalidatePath("/dashboard");
  revalidatePath("/account");
  return { ok: true };
}

export type CancelVisitState = {
  ok: boolean;
  error?: string;
  cancellationRequested?: { date: string; time: string };
};

export async function cancelVisit(
  _previousState: CancelVisitState,
  formData: FormData,
): Promise<CancelVisitState> {
  const appointmentId = String(formData.get("appointmentId") ?? "");
  if (!UUID.test(appointmentId)) {
    return { ok: false, error: "This appointment could not be identified. Refresh the page and try again." };
  }

  const account = await getCurrentPatientAccount();
  if (!account.signedIn) {
    return { ok: false, error: "Sign in to cancel your visit." };
  }
  if (!account.patient) {
    return { ok: false, error: "We could not match this account to a patient record. Contact reception for help." };
  }
  const patient = account.patient;

  const today = todayISO();
  const now = currentClinicTime();
  const db = getDb();
  const cancellationRequestedAt = new Date();
  const result = await db.transaction(async (tx) => {
    const [nextVisit] = await tx.select({
      id: appointments.id,
      cancellationRequestedAt: appointments.cancellationRequestedAt,
    }).from(appointments).where(and(
      eq(appointments.patientId, patient.id),
      eq(appointments.status, "confirmed"),
      or(
        gt(appointments.apptDate, today),
        and(eq(appointments.apptDate, today), gt(appointments.startTime, now)),
      ),
    )).orderBy(asc(appointments.apptDate), asc(appointments.startTime)).limit(1);
    if (nextVisit?.id !== appointmentId) {
      return { error: "Your next confirmed visit has changed. Refresh the page before requesting cancellation." };
    }
    if (nextVisit.cancellationRequestedAt) {
      return { error: "A cancellation request for this visit is already awaiting review." };
    }

    const [requested] = await tx.update(appointments)
      .set({ cancellationRequestedAt, updatedAt: cancellationRequestedAt })
      .where(and(
        eq(appointments.id, appointmentId),
        eq(appointments.patientId, patient.id),
        eq(appointments.status, "confirmed"),
        isNull(appointments.cancellationRequestedAt),
        or(
          gt(appointments.apptDate, today),
          and(eq(appointments.apptDate, today), gt(appointments.startTime, now)),
        ),
      ))
      .returning({ date: appointments.apptDate, time: appointments.startTime });
    if (!requested) return { error: "This visit is no longer available to request cancellation. Refresh the page to check its status." };

    if (patient.portalNotificationsEnabled) {
      await tx.insert(patientNotifications).values({
        patientId: patient.id,
        appointmentId,
        kind: "cancellation-request",
        title: "Cancellation request sent",
        message: `Your cancellation request for ${fmtDate(requested.date)} at ${fmtTime(requested.time)} is awaiting clinic review.`,
      });
    }
    return { requested };
  });
  if ("error" in result) return { ok: false, error: result.error };
  const { requested } = result;

  await logAudit(
    { userId: account.userId, name: account.patient.fullName, role: "patient" },
    {
      action: "request_cancellation",
      entity: "appointment",
      entityId: appointmentId,
      before: { status: "confirmed", cancellationRequestedAt: null },
      after: { status: "confirmed", cancellationRequestedAt: cancellationRequestedAt.toISOString() },
    },
  );
  revalidatePath("/contact");
  revalidatePath("/calendar");
  revalidatePath("/reservations");
  revalidatePath("/dashboard");
  revalidatePath("/account");

  return {
    ok: true,
    cancellationRequested: {
      date: requested.date,
      time: requested.time.slice(0, 5),
    },
  };
}
