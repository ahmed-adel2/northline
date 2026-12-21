import { and, asc, desc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { appointmentReservations, appointments, getDb, patients, staffMembers } from "@/db";
import { can, requireViewAccess } from "@/lib/auth";
import { addDays, todayISO } from "@/lib/format";
import { ReservationQueueClient } from "./reservations-client";

export const metadata = { title: "Appointment Requests — Northline Dental Clinic" };

export default async function ReservationsPage() {
  const session = await requireViewAccess("reservations:manage");
  const db = getDb();
  const recoverySince = addDays(todayISO(), -14);

  const [reservationRows, cancellationRows, doctors, recoveryRows] = await Promise.all([
    db.select({
      id: appointmentReservations.id,
      patientName: appointmentReservations.patientName,
      phone: appointmentReservations.phone,
      visitReason: appointmentReservations.visitReason,
      notes: appointmentReservations.notes,
      requestedDate: appointmentReservations.requestedDate,
      requestedTime: appointmentReservations.requestedTime,
      preferredDoctorId: appointmentReservations.preferredDoctorId,
      preferredDoctorName: staffMembers.fullName,
    }).from(appointmentReservations)
      .leftJoin(staffMembers, eq(appointmentReservations.preferredDoctorId, staffMembers.id))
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
        eq(staffMembers.role, "dentist"),
        eq(staffMembers.active, true),
      ))
      .orderBy(asc(staffMembers.fullName)),
    db.select({
      id: appointments.id,
      patientName: patients.fullName,
      phone: patients.phone,
      date: appointments.apptDate,
      time: appointments.startTime,
      procedure: appointments.procedure,
      status: appointments.status,
      doctorName: staffMembers.fullName,
    }).from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .leftJoin(staffMembers, eq(appointments.doctorId, staffMembers.id))
      .where(and(
        inArray(appointments.status, ["cancelled", "no-show"]),
        gte(appointments.apptDate, recoverySince),
      ))
      .orderBy(desc(appointments.apptDate), desc(appointments.startTime))
      .limit(50),
  ]);

  return (
    <ReservationQueueClient
      reservations={reservationRows}
      cancellations={cancellationRows}
      recovery={recoveryRows}
      doctors={doctors}
      canManage={can(session.role, "reservations:manage")}
    />
  );
}
