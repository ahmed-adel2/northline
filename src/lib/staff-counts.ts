import { and, count, eq, isNotNull, lte, ne } from "drizzle-orm";
import { cache } from "react";
import { appointmentReservations, appointments, getDb, tasks } from "@/db";
import { todayISO } from "@/lib/format";

export const getDueTaskCount = cache(async (): Promise<number | null> => {
  try {
    const [row] = await getDb()
      .select({ n: count() })
      .from(tasks)
      .where(and(ne(tasks.status, "done"), lte(tasks.dueDate, todayISO())));
    return row?.n ?? 0;
  } catch (error) {
    console.error("Failed to load due-task count", error);
    return null;
  }
});

export const getOpenRequestCount = cache(async (): Promise<number | null> => {
  try {
    const db = getDb();
    const [reservationRows, cancellationRows] = await Promise.all([
      db.select({ n: count() }).from(appointmentReservations)
        .where(eq(appointmentReservations.status, "pending")),
      db.select({ n: count() }).from(appointments)
        .where(and(
          eq(appointments.status, "confirmed"),
          isNotNull(appointments.cancellationRequestedAt),
        )),
    ]);

    return (reservationRows[0]?.n ?? 0) + (cancellationRows[0]?.n ?? 0);
  } catch (error) {
    console.error("Failed to load appointment request count", error);
    return null;
  }
});
