"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Role } from "@/lib/auth";

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  roles?: Role[];
};

export const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "Front Desk",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
        ),
      },
      {
        href: "/patients",
        label: "Patients",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: "/calendar",
        label: "Calendar",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        ),
      },
      {
        href: "/reservations",
        label: "Requests",
        roles: ["owner", "dentist", "receptionist"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z" />
            <path d="m9 15 2 2 4-4" />
          </svg>
        ),
      },
      {
        href: "/tasks",
        label: "Tasks",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        ),
      },
      {
        href: "/qr",
        label: "QR Codes",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3z" /><path d="M17 17h4v4h-4z" />
          </svg>
        ),
      },
    ],
  },
  {
    label: "Clinical",
    items: [
      {
        href: "/clinical",
        label: "Tooth Chart",
        roles: ["owner", "dentist"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2C8 2 5 5 5 9c0 2.5 1 4.5 2.5 6L9 21h6l1.5-6C18 13.5 19 11.5 19 9c0-4-3-7-7-7z" />
          </svg>
        ),
      },
      {
        href: "/treatment-plans",
        label: "Treatment Plans",
        roles: ["owner", "dentist"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><line x1="10" y1="9" x2="8" y2="9" />
          </svg>
        ),
      },
      {
        href: "/labs",
        label: "Labs",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v11m0 0H5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-4m-5 0V9" />
          </svg>
        ),
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        href: "/invoices",
        label: "Invoices",
        roles: ["owner", "receptionist"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /><line x1="6" y1="15" x2="10" y2="15" />
          </svg>
        ),
      },
      {
        href: "/insurance",
        label: "Insurance",
        roles: ["owner", "receptionist"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        ),
      },
      {
        href: "/analytics",
        label: "Analytics",
        roles: ["owner"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        ),
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        href: "/expenses",
        label: "Expenses",
        roles: ["owner"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 10h18M7 15h3" />
          </svg>
        ),
      },
      {
        href: "/inventory",
        label: "Inventory",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" />
          </svg>
        ),
      },
      {
        href: "/staff",
        label: "Staff",
        roles: ["owner"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: "/settings",
        label: "Settings",
        roles: ["owner"],
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        ),
      },
    ],
  },
];

export function Sidebar({
  taskDueCount,
  reservationRequestCount,
  role,
}: {
  taskDueCount?: number | null;
  reservationRequestCount?: number | null;
  role: Role;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));

  return (
    <aside className={`sidebar${collapsed ? " collapsed" : ""}`} aria-label="Module navigation">
      <div className="sidebar-brand">
        <Link href="/dashboard" className="brand-link" title="Northline Dental Clinic">
          <div className="brand-mark-wrapper">
            <svg className="brand-tooth-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2C8 2 5 5 5 9c0 2.5 1 4.5 2.5 6L9 21h6l1.5-6C18 13.5 19 11.5 19 9c0-4-3-7-7-7z" />
            </svg>
          </div>
          {!collapsed && (
            <div className="brand-title-wrap">
              <span className="brand-name">Northline Dental</span>
              <span className="brand-sub">Clinical Portal</span>
            </div>
          )}
        </Link>
        <button
          className="sidebar-toggle"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {collapsed ? (
              <polyline points="9 18 15 12 9 6" />
            ) : (
              <polyline points="15 18 9 12 15 6" />
            )}
          </svg>
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {navSections.map((section) => {
          const visibleItems = section.items;
          return (
          <div key={section.label} className="nav-section">
            {!collapsed && (
              <span className="nav-section-label">{section.label}</span>
            )}
            <ul className="module-list">
              {visibleItems.map((item) => {
                const allowed = role === "owner" || role === "visitor" || !item.roles || item.roles.includes(role);
                const active = allowed && isActive(item.href);
                const hasTaskCount = item.href === "/tasks" && taskDueCount !== undefined;
                const hasRequestCount = item.href === "/reservations" && reservationRequestCount !== undefined;
                const count = hasTaskCount
                  ? taskDueCount
                  : hasRequestCount
                    ? reservationRequestCount
                    : undefined;
                const badge = count ?? item.badge;
                const showBadge = hasTaskCount || hasRequestCount
                  ? count === null || (typeof count === "number" && count > 0)
                  : typeof badge === "number" && badge > 0;
                const collapsedLabel = collapsed && hasRequestCount
                  ? reservationRequestCount === null
                    ? "Requests, count unavailable"
                    : `Requests, ${reservationRequestCount} pending`
                  : collapsed && hasTaskCount && taskDueCount === null
                    ? "Tasks, count unavailable"
                    : undefined;
                return (
                  <li key={item.label}>
                    {allowed ? (
                      <Link
                        href={item.href}
                        className={`module-link${active ? " active" : ""}`}
                        aria-current={active ? "page" : undefined}
                        aria-label={collapsedLabel}
                        title={collapsed ? item.label : undefined}
                      >
                        <span className="module-icon">{item.icon}</span>
                        {!collapsed && <span className="module-label">{item.label}</span>}
                        {!collapsed && showBadge ? (
                          <span className="nav-badge">{count === null ? "!" : badge}</span>
                        ) : null}
                        {active && <span className="module-indicator" aria-hidden="true" />}
                      </Link>
                    ) : (
                      <span
                        className="module-link disabled"
                        aria-disabled="true"
                        aria-label={`${item.label}, unavailable for your role`}
                        title={`${item.label} — unavailable for your role`}
                      >
                      <span className="module-icon">{item.icon}</span>
                      {!collapsed && <span className="module-label">{item.label}</span>}
                      {!collapsed && showBadge ? (
                        <span className="nav-badge">{count === null ? "!" : badge}</span>
                      ) : null}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-status-card">
          <span className="status-indicator-dot" aria-hidden="true" />
          {!collapsed && (
            <div className="sidebar-status-text">
              <span className="status-name">Clinic System</span>
              <span className="status-sub">Operational · v2.4</span>
            </div>
          )}
        </div>
        <Link href="/" className={`module-link${collapsed ? " module-link-icon-only" : ""}`} title={collapsed ? "Public site" : undefined} target="_blank" rel="noopener noreferrer">
          <span className="module-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </span>
          {!collapsed && <span className="module-label">Public website ↗</span>}
        </Link>
      </div>
    </aside>
  );
}
