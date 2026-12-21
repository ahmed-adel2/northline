import { and, asc, eq, gt, gte, lte, notInArray, or } from "drizzle-orm";
import { appointmentReservations, appointments, getDb, staffMembers } from "@/db";
import { addDays } from "@/lib/format";
import { getPublicClinicSettings, type OpeningHour } from "@/lib/public-clinic-settings";
import { getCurrentPatientAccount } from "@/lib/patient-account";
import { ContactClient, type ContactAvailabilityDay } from "./contact-client";

export const dynamic = "force-dynamic";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME_ZONE = process.env.NEXT_PUBLIC_CLINIC_TZ || "Africa/Cairo";
const SLOT_MINUTES = 30;

function minuteOfDay(value: string) {
  if (!/^\d{2}:\d{2}/.test(value)) return null;
  const [hour, minute] = value.slice(0, 5).split(":").map(Number);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function timeFromMinutes(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function getClinicNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    minute: Number(value("hour")) * 60 + Number(value("minute")),
  };
}

function makeAvailability(
  openingHours: OpeningHour[],
  busyTimes: { date: string; start: string; end: string }[],
  today: string,
  currentMinute: number,
): ContactAvailabilityDay[] {
  return Array.from({ length: 14 }, (_, offset) => {
    const date = addDays(today, offset);
    const weekday = DAY_NAMES[new Date(`${date}T12:00:00Z`).getUTCDay()];
    const hours = openingHours.find((item) => item.day === weekday);
    const start = hours?.open ? minuteOfDay(hours.from) : null;
    const end = hours?.open ? minuteOfDay(hours.to) : null;
    const isOpen = Boolean(hours?.open && start !== null && end !== null && end > start);
    const slots: ContactAvailabilityDay["slots"] = [];

    if (isOpen && start !== null && end !== null) {
      for (let minute = start; minute + SLOT_MINUTES <= end; minute += SLOT_MINUTES) {
        const time = timeFromMinutes(minute);
        const isPast = date === today && minute < currentMinute;
        const isBusy = busyTimes.some((busy) => {
          if (busy.date !== date) return false;
          const busyStart = minuteOfDay(busy.start);
          const busyEnd = minuteOfDay(busy.end);
          return busyStart !== null && busyEnd !== null && minute < busyEnd && minute + SLOT_MINUTES > busyStart;
        });
        slots.push({ time, booked: isPast || isBusy });
      }
    }

    return { date, weekday, closed: !isOpen, slots };
  });
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string | string[]; doctor?: string | string[] }>;
}) {
  const sp = await searchParams;
  const initialVisitReason = (Array.isArray(sp.reason) ? sp.reason[0] : sp.reason)?.trim().slice(0, 120) || "Consultation";
  const initialDoctorId = (Array.isArray(sp.doctor) ? sp.doctor[0] : sp.doctor)?.trim() || "";
  const today = getClinicNow();
  const lastDay = addDays(today.date, 13);
  const db = getDb();
  const [settings, account, busyAppointments, pendingRequests, doctors] = await Promise.all([
    getPublicClinicSettings(),
    getCurrentPatientAccount(),
    db
      .select({ date: appointments.apptDate, start: appointments.startTime, end: appointments.endTime })
      .from(appointments)
      .where(and(
        gte(appointments.apptDate, today.date),
        lte(appointments.apptDate, lastDay),
        notInArray(appointments.status, ["cancelled", "no-show"]),
      )),
    db
      .select({
        date: appointmentReservations.requestedDate,
        start: appointmentReservations.requestedTime,
      })
      .from(appointmentReservations)
      .where(and(
        eq(appointmentReservations.status, "pending"),
        gte(appointmentReservations.requestedDate, today.date),
        lte(appointmentReservations.requestedDate, lastDay),
      )),
    db.select({
      id: staffMembers.id,
      fullName: staffMembers.fullName,
    }).from(staffMembers)
      .where(and(
        eq(staffMembers.role, "dentist"),
        eq(staffMembers.active, true),
      ))
      .orderBy(asc(staffMembers.fullName)),
  ]);
  const nextVisitRows = account.patient
    ? await db
        .select({
          id: appointments.id,
          date: appointments.apptDate,
          time: appointments.startTime,
          cancellationRequestedAt: appointments.cancellationRequestedAt,
          doctorName: staffMembers.fullName,
        })
        .from(appointments)
        .leftJoin(staffMembers, eq(appointments.doctorId, staffMembers.id))
        .where(and(
          eq(appointments.patientId, account.patient.id),
          eq(appointments.status, "confirmed"),
          or(
            gt(appointments.apptDate, today.date),
            and(eq(appointments.apptDate, today.date), gt(appointments.startTime, timeFromMinutes(today.minute))),
          ),
        ))
        .orderBy(asc(appointments.apptDate), asc(appointments.startTime))
        .limit(1)
    : [];
  const availability = makeAvailability(
    settings.openingHours,
    [
      ...busyAppointments.map((appointment) => ({
        date: appointment.date,
        start: appointment.start,
        end: appointment.end,
      })),
      ...pendingRequests.map((request) => {
        const start = request.start.slice(0, 5);
        const startMinute = minuteOfDay(start) ?? 0;
        return {
          date: request.date,
          start,
          end: timeFromMinutes(startMinute + SLOT_MINUTES),
        };
      }),
    ],
    today.date,
    today.minute,
  );

  return (
    <ContactClient
      phone={settings.phone}
      email={settings.email}
      address={settings.address}
      availability={availability}
      doctors={doctors}
      initialVisitReason={initialVisitReason}
      initialDoctorId={doctors.some((doctor) => doctor.id === initialDoctorId) ? initialDoctorId : ""}
      signedIn={account.signedIn}
      accountLinked={Boolean(account.patient)}
      nextVisit={nextVisitRows[0] ? {
        id: nextVisitRows[0].id,
        date: nextVisitRows[0].date,
        time: nextVisitRows[0].time.slice(0, 5),
        doctorName: nextVisitRows[0].doctorName,
        cancellationPending: Boolean(nextVisitRows[0].cancellationRequestedAt),
      } : null}
    />
  );
}
