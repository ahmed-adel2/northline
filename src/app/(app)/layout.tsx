import "@/app/(app)/internal.css";
import "@/app/(app)/polish.css";
import "@/app/(app)/mobile.css";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/internal/sidebar";
import { TopBar } from "@/components/internal/topbar";
import { MobileNav } from "@/components/internal/mobile-nav";
import { getSession } from "@/lib/auth";
import { and, count, eq, isNotNull, lte, ne } from "drizzle-orm";
import { appointmentReservations, appointments, getDb, tasks } from "@/db";
import { todayISO } from "@/lib/format";

export const dynamic = "force-dynamic";

async function getDueTaskCount() {
  try {
    const [r] = await getDb().select({ n: count() }).from(tasks)
      .where(and(ne(tasks.status, "done"), lte(tasks.dueDate, todayISO())));
    return r?.n ?? 0;
  } catch (error) {
    console.error("Failed to load due-task count", error);
    return null;
  }
}

async function getOpenRequestCount(): Promise<number | null> {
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
}

export default async function StaffLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await getSession();
  const canManageRequests = session.role === "owner" || session.role === "receptionist";
  const [dueTasks, requestCount] = await Promise.all([
    getDueTaskCount(),
    canManageRequests ? getOpenRequestCount() : Promise.resolve(undefined),
  ]);

  return (
    <div className="internal-shell">
      <Sidebar taskDueCount={dueTasks} reservationRequestCount={requestCount} role={session.role} />
      <TopBar role={session.role} dueCount={dueTasks} />
      <div className="internal-body">
        <main className="internal-content">
          <div className="internal-container">
            {children}
          </div>
        </main>
      </div>
      <MobileNav role={session.role} />
    </div>
  );
}
