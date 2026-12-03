import { and, gte, lte, notInArray } from "drizzle-orm";
import { appointments, getDb } from "@/db";
import { addDays } from "@/lib/format";
import { getPublicClinicSettings, type OpeningHour } from "@/lib/public-clinic-settings";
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

export default async function ContactPage() {
  const settings = await getPublicClinicSettings();
  const today = getClinicNow();
  const lastDay = addDays(today.date, 13);
  const busyAppointments = await getDb()
    .select({ date: appointments.apptDate, start: appointments.startTime, end: appointments.endTime })
    .from(appointments)
    .where(and(
      gte(appointments.apptDate, today.date),
      lte(appointments.apptDate, lastDay),
      notInArray(appointments.status, ["cancelled", "no-show"]),
    ));
  const availability = makeAvailability(
    settings.openingHours,
    busyAppointments.map((appointment) => ({
      date: appointment.date,
      start: appointment.start,
      end: appointment.end,
    })),
    today.date,
    today.minute,
  );

  return (
    <ContactClient
      phone={settings.phone}
      email={settings.email}
      address={settings.address}
      availability={availability}
    />
  );
}
