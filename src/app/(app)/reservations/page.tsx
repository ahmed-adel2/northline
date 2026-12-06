import { and, asc, eq, isNotNull, inArray } from "drizzle-orm";
import { appointmentReservations, appointments, getDb, patients, staffMembers } from "@/db";
import { requirePerm } from "@/lib/auth";
import { ReservationQueueClient } from "./reservations-client";

export const metadata = { title: "Appointment Requests — Northline Dental Clinic" };

export default async function ReservationsPage() {
  await requirePerm("reservations:manage");
  const db = getDb();

  const [reservationRows, cancellationRows, doctors] = await Promise.all([
    db.select({
      id: appointmentReservations.id,
      patientName: appointmentReservations.patientName,
      phone: appointmentReservations.phone,
      visitReason: appointmentReservations.visitReason,
      notes: appointmentReservations.notes,
      requestedDate: appointmentReservations.requestedDate,
      requestedTime: appointmentReservations.requestedTime,
    }).from(appointmentReservations)
      .where(eq(appointmentReservations.status, "pending"))
      .orderBy(asc(appointmentReservations.requestedDate), asc(appointmentReservations.requestedTime))
      .limit(100),
    db.select({
      id: appointments.id,
      patientName: patients.fullName,
      date: appointments.apptDate,
      time: appointments.startTime,
      requestedAt: appointments.cancellationRequestedAt,
    }).from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(and(
        eq(appointments.status, "confirmed"),
        isNotNull(appointments.cancellationRequestedAt),
      ))
      .orderBy(asc(appointments.apptDate), asc(appointments.startTime))
      .limit(100),
    db.select({
      id: staffMembers.id,
      fullName: staffMembers.fullName,
    }).from(staffMembers)
      .where(and(
        inArray(staffMembers.role, ["dentist", "owner"]),
        eq(staffMembers.active, true),
      ))
      .orderBy(asc(staffMembers.fullName)),
  ]);

  return (
    <ReservationQueueClient
      reservations={reservationRows}
      cancellations={cancellationRows}
      doctors={doctors}
    />
  );
}
