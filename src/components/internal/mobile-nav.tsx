"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navSections } from "@/components/internal/sidebar";
import type { Role } from "@/lib/auth";

const ALL = navSections.flatMap((s) => s.items);
const icon = (href: string) => ALL.find((i) => i.href === href)?.icon;
const TABS = [
  { href: "/dashboard", label: "Home" },
  { href: "/calendar", label: "Schedule" },
  { href: "/patients", label: "Patients" },
  { href: "/tasks", label: "Tasks" },
];

export function MobileNav({ role }: { role: Role }) {
  const path = usePathname();
  // The sheet is "open" only for the path it was opened on, so navigating closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const setOpen = (v: boolean) => setOpenAt(v ? path : null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ pointerId: number; startY: number; startedAt: number } | null>(null);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
      dragStart.current = null;
    };
  }, [open]);

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragStart.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startedAt: performance.now(),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    event.preventDefault();
  };
  const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    setDragOffset(Math.max(0, event.clientY - dragStart.current.startY));
  };
  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const distance = event.clientY - start.startY;
    const velocity = distance / Math.max(1, performance.now() - start.startedAt);
    if (distance > 96 || (distance > 32 && velocity > 0.65)) setOpen(false);
    dragStart.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };
  const cancelDrag = () => {
    dragStart.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };

  const on = (h: string) => path === h || path.startsWith(`${h}/`);
  const inTabs = TABS.some((t) => on(t.href));

  return (
    <>
      <nav className="m-nav" aria-label="Primary">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={on(t.href) ? "on" : ""} aria-current={on(t.href) ? "page" : undefined}>
            {icon(t.href)}<span>{t.label}</span>
          </Link>
        ))}
        <button type="button" className={!inTabs || open ? "on" : ""} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
          </svg>
          <span>More</span>
        </button>
      </nav>

      {open && (
        <div className="m-sheet" role="dialog" aria-modal="true" aria-label="All modules">
          <button type="button" className="m-sheet-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div
            className={`m-sheet-panel${isDragging ? " is-dragging" : ""}`}
            style={dragOffset > 0 ? { transform: `translateY(${dragOffset}px)` } : undefined}
          >
            <div
              className="m-sheet-drag-handle"
              aria-hidden="true"
              onPointerDown={handleDragStart}
              onPointerMove={handleDragMove}
              onPointerUp={finishDrag}
              onPointerCancel={cancelDrag}
            >
              <span />
            </div>
            <div className="m-sheet-head">
              <strong>All modules</strong>
              <button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Close</button>
            </div>
            {navSections.map((s) => {
              const items = s.items.filter((item) => role === "visitor" || !item.roles || item.roles.includes(role));
              if (!items.length) return null;
              return (
              <section key={s.label}>
                <h3>{s.label}</h3>
                <ul>
                  {items.map((i) => (
                    <li key={i.href}>
                      <Link href={i.href} className={on(i.href) ? "on" : ""}>{i.icon}<span>{i.label}</span></Link>
                    </li>
                  ))}
                </ul>
              </section>
              );
            })}
            <Link href="/" className="m-sheet-public">View public site</Link>
          </div>
        </div>
      )}
    </>
  );
}
