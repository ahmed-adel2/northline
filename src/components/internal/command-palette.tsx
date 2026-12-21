"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type SearchHit = { href: string; label: string; meta: string; group?: string };
type SearchResults = {
  patients: SearchHit[];
  appointments: SearchHit[];
  invoices: SearchHit[];
};

const QUICK_LINKS: SearchHit[] = [
  { href: "/dashboard", label: "Dashboard", meta: "Today's overview" },
  { href: "/calendar", label: "Calendar", meta: "Schedule & visits" },
  { href: "/patients", label: "Patients", meta: "Directory & records" },
  { href: "/reservations", label: "Requests & Recovery", meta: "Queue & no-shows" },
  { href: "/tasks", label: "Tasks", meta: "Follow-ups & recalls" },
  { href: "/invoices", label: "Invoices", meta: "Billing & payments" },
  { href: "/labs", label: "Lab Orders", meta: "Track lab work" },
  { href: "/analytics", label: "Analytics", meta: "Revenue & shares" },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [results, setResults] = useState<SearchResults>({
    patients: [],
    appointments: [],
    invoices: [],
  });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/staff/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResults;
          setResults(data);
          setActiveIndex(0);
        }
      } catch {
        // ignore abort errors
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const trimmed = query.trim().toLowerCase();
  const filteredLinks = useMemo(
    () =>
      trimmed
        ? QUICK_LINKS.filter(
            (l) =>
              l.label.toLowerCase().includes(trimmed) ||
              l.meta.toLowerCase().includes(trimmed),
          )
        : QUICK_LINKS,
    [trimmed],
  );

  const flatItems = useMemo<SearchHit[]>(
    () => [
      ...results.patients.map((item) => ({ ...item, group: "patients" })),
      ...results.appointments.map((item) => ({ ...item, group: "appointments" })),
      ...results.invoices.map((item) => ({ ...item, group: "invoices" })),
      ...filteredLinks.map((item) => ({ ...item, group: "links" })),
    ],
    [results, filteredLinks],
  );

  const safeActiveIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : 0;

  function closeModal() {
    setOpen(false);
    setActiveIndex(0);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    setActiveIndex(0);
    if (value.trim().length < 2) {
      setResults({ patients: [], appointments: [], invoices: [] });
      setLoading(false);
    }
  }

  function navigate(href: string) {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    setResults({ patients: [], appointments: [], invoices: [] });
    router.push(href);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatItems.length > 0) setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === "Enter" && flatItems[safeActiveIndex]) {
      e.preventDefault();
      navigate(flatItems[safeActiveIndex].href);
    }
  }

  const hasHits =
    results.patients.length > 0 ||
    results.appointments.length > 0 ||
    results.invoices.length > 0;

  let cursor = 0;

  return (
    <>
      <div className="search-wrap">
        <button
          ref={triggerRef}
          type="button"
          className="command-trigger"
          onClick={() => setOpen(true)}
          aria-label="Open quick search (Ctrl+K)"
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span className="command-trigger-label">Search patients, visits, invoices…</span>
          <span className="search-shortcut" aria-hidden="true">⌘K</span>
        </button>
      </div>

      {open && (
        <div
          className="cmd-backdrop"
          role="presentation"
          onClick={closeModal}
        >
          <div
            className="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cmd-header">
              <svg
                className="cmd-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                className="cmd-input"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search by patient name, P-001, 010..., visit, or INV-..."
                aria-label="Quick search query"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="cmd-esc-btn"
                onClick={closeModal}
                aria-label="Close quick search"
              >
                Esc
              </button>
            </div>

            <div className="cmd-body">
              {loading && (
                <p className="cmd-status" role="status">
                  Searching records…
                </p>
              )}

              {!loading && query.trim().length >= 2 && !hasHits && filteredLinks.length === 0 && (
                <p className="cmd-empty" role="status">
                  No matches found for &ldquo;{query.trim()}&rdquo;.
                </p>
              )}

              {results.patients.length > 0 && (
                <div className="cmd-section">
                  <div className="cmd-section-label">Patients</div>
                  <div className="cmd-list">
                    {results.patients.map((item) => {
                      const idx = cursor++;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          className={`cmd-item${safeActiveIndex === idx ? " is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigate(item.href)}
                        >
                          <span className="cmd-item-text">
                            <span className="cmd-item-label">{item.label}</span>
                            <span className="cmd-item-meta">{item.meta}</span>
                          </span>
                          <span className="cmd-item-arrow" aria-hidden="true">→</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.appointments.length > 0 && (
                <div className="cmd-section">
                  <div className="cmd-section-label">Upcoming appointments</div>
                  <div className="cmd-list">
                    {results.appointments.map((item) => {
                      const idx = cursor++;
                      return (
                        <button
                          key={`${item.href}-${item.label}`}
                          type="button"
                          className={`cmd-item${safeActiveIndex === idx ? " is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigate(item.href)}
                        >
                          <span className="cmd-item-text">
                            <span className="cmd-item-label">{item.label}</span>
                            <span className="cmd-item-meta">{item.meta}</span>
                          </span>
                          <span className="cmd-item-arrow" aria-hidden="true">→</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.invoices.length > 0 && (
                <div className="cmd-section">
                  <div className="cmd-section-label">Invoices</div>
                  <div className="cmd-list">
                    {results.invoices.map((item) => {
                      const idx = cursor++;
                      return (
                        <button
                          key={`${item.label}-${idx}`}
                          type="button"
                          className={`cmd-item${safeActiveIndex === idx ? " is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigate(item.href)}
                        >
                          <span className="cmd-item-text">
                            <span className="cmd-item-label">{item.label}</span>
                            <span className="cmd-item-meta">{item.meta}</span>
                          </span>
                          <span className="cmd-item-arrow" aria-hidden="true">→</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredLinks.length > 0 && (
                <div className="cmd-section">
                  <div className="cmd-section-label">Quick navigation</div>
                  <div className="cmd-nav-grid">
                    {filteredLinks.map((item) => {
                      const idx = cursor++;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          className={`cmd-nav-item${safeActiveIndex === idx ? " is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigate(item.href)}
                        >
                          <span className="cmd-item-text">
                            <span className="cmd-item-label">{item.label}</span>
                            <span className="cmd-item-meta">{item.meta}</span>
                          </span>
                          <span className="cmd-item-arrow" aria-hidden="true">→</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="cmd-footer" aria-hidden="true">
              <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
              <span><kbd>↵</kbd> Open</span>
              <span><kbd>Esc</kbd> Close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
