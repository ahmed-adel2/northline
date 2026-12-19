import "@/app/(app)/internal.css";
import "@/app/(app)/polish.css";
import "@/app/(app)/mobile.css";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/internal/sidebar";
import { TopBar } from "@/components/internal/topbar";
import { MobileNav } from "@/components/internal/mobile-nav";
import { getSession } from "@/lib/auth";
import { getDueTaskCount, getOpenRequestCount } from "@/lib/staff-counts";

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await getSession();
  const canManageRequests = session.role === "owner" || session.role === "receptionist" || session.role === "visitor";
  const [dueTasks, requestCount] = await Promise.all([
    getDueTaskCount(),
    canManageRequests ? getOpenRequestCount() : Promise.resolve(undefined),
  ]);

  return (
    <div className="internal-shell">
      <Sidebar taskDueCount={dueTasks} reservationRequestCount={requestCount} role={session.role} />
      <TopBar role={session.role} dueCount={dueTasks} userName={session.name} />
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
