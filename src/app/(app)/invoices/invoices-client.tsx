"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { addDays, downloadCsv, formatCurrency, fmtDate as formatDate, fmtDateTime, todayISO } from "@/lib/format";
import { ArrowUpRight } from "@/components/icons";
import { createInvoice, deleteInvoice, recordInvoicePayment, logReportExport, updateInvoice } from "./actions";
import { Invoice } from "@/db";

const STATUS_FILTERS = ["All", "issued", "paid", "partial", "overdue", "draft"];
const INVOICE_PAGE_SIZE = 10;

type InvoiceDateRange = "last-week" | "last-month" | "all-time";

function InvoiceRowActions({
  invoice,
  canWrite,
  onEdit,
  onPrint,
  onRecordPayment,
  onDelete,
}: {
  invoice: Invoice;
  canWrite: boolean;
  onEdit: () => void;
  onPrint: () => void;
  onRecordPayment: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = `invoice-actions-${invoice.id}`;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const closeOnViewportChange = () => setOpen(false);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("scroll", closeOnViewportChange, true);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("scroll", closeOnViewportChange, true);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [open]);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }

    const bounds = triggerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const menuWidth = 144;
    const menuHeight = parseFloat(invoice.balance) > 0 ? 190 : 145;
    const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = bounds.bottom + menuHeight + 8 <= window.innerHeight
      ? bounds.bottom + 6
      : Math.max(8, bounds.top - menuHeight - 6);
    setMenuPosition({ top, left });
    setOpen(true);
  };

  return (
    <div className="invoice-actions-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="invoice-actions-trigger"
        aria-label={`More actions for invoice ${invoice.invoiceNo}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={toggleMenu}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && menuPosition && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="invoice-actions-popover"
          role="group"
          aria-label={`Actions for invoice ${invoice.invoiceNo}`}
          style={{ position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", bottom: "auto" }}
        >
          <button type="button" className="button button-secondary" disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined} onClick={() => { setOpen(false); onEdit(); }}>
            Edit
          </button>
          <button type="button" className="button button-secondary" onClick={() => { setOpen(false); onPrint(); }}>
            Print
          </button>
          {parseFloat(invoice.balance) > 0 && (
            <button type="button" className="button button-primary" disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined} onClick={() => { setOpen(false); onRecordPayment(); }}>
              Confirm payment
            </button>
          )}
          <button type="button" className="button button-secondary actions-menu-delete" disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined} onClick={() => { setOpen(false); onDelete(); }}>
            Delete
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function InvoicesClient({
  initialInvoices,
  patients,
  doctors,
  clinicName,
  canWrite,
}: {
  initialInvoices: Invoice[];
  patients: Array<{ id: string; name: string }>;
  doctors: Array<{ id: string; name: string; active: boolean }>;
  clinicName: string;
  canWrite: boolean;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateRange, setDateRange] = useState<InvoiceDateRange>("all-time");
  const [invoicePage, setInvoicePage] = useState(1);
  const [showInvoiceOverflowHint, setShowInvoiceOverflowHint] = useState(false);
  const invoiceTableWrapRef = useRef<HTMLDivElement>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [submitting, setSubmitting] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState("");
  const [editValues, setEditValues] = useState({ patientId: "", doctorId: "", invoiceNo: "", issueDate: "", dueDate: "", subtotal: "", discount: "", tax: "", status: "issued", insurance: "", insuranceClaim: "", notes: "" });

  // New invoice form state
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || "");
  const [newDoctorId, setNewDoctorId] = useState("");
  const [newSubtotal, setNewSubtotal] = useState("500");
  const [newIncludeVat, setNewIncludeVat] = useState(true);
  const [newDueDate, setNewDueDate] = useState("2026-12-15");
  const [newInsurance, setNewInsurance] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [createError, setCreateError] = useState("");
  const newSubtotalAmount = Number(newSubtotal) || 0;
  const newTaxAmount = newIncludeVat ? Math.round(newSubtotalAmount * 0.14) : 0;
  const newInvoiceTotal = newSubtotalAmount + newTaxAmount;

  const filteredInvoices = useMemo(() => {
    const today = todayISO();
    const cutoff = dateRange === "last-week"
      ? addDays(today, -6)
      : dateRange === "last-month"
        ? addDays(today, -29)
        : null;

    return invoices
      .filter((inv) => {
        const matchSearch =
          inv.patientName.toLowerCase().includes(search.toLowerCase()) ||
          inv.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
          (inv.insurance && inv.insurance.toLowerCase().includes(search.toLowerCase()));
        const matchStatus =
          statusFilter === "All" ||
          inv.status.toLowerCase() === statusFilter.toLowerCase();
        const matchDate = cutoff === null ||
          (inv.issueDate >= cutoff && inv.issueDate <= today);
        return matchSearch && matchStatus && matchDate;
      })
      .sort((a, b) =>
        b.issueDate.localeCompare(a.issueDate) ||
        b.createdAt.getTime() - a.createdAt.getTime(),
      );
  }, [invoices, search, statusFilter, dateRange]);
  const totalInvoicePages = Math.max(1, Math.ceil(filteredInvoices.length / INVOICE_PAGE_SIZE));
  const currentInvoicePage = Math.min(invoicePage, totalInvoicePages);
  const visibleInvoices = filteredInvoices.slice(
    (currentInvoicePage - 1) * INVOICE_PAGE_SIZE,
    currentInvoicePage * INVOICE_PAGE_SIZE,
  );
  const firstVisibleInvoice = filteredInvoices.length === 0
    ? 0
    : (currentInvoicePage - 1) * INVOICE_PAGE_SIZE + 1;
  const lastVisibleInvoice = Math.min(currentInvoicePage * INVOICE_PAGE_SIZE, filteredInvoices.length);

  useEffect(() => {
    const tableWrap = invoiceTableWrapRef.current;
    if (!tableWrap) return;

    const updateOverflowHint = () => {
      setShowInvoiceOverflowHint(
        tableWrap.scrollLeft <= 1 &&
          tableWrap.scrollLeft + tableWrap.clientWidth < tableWrap.scrollWidth - 1,
      );
    };

    updateOverflowHint();
    tableWrap.addEventListener("scroll", updateOverflowHint, { passive: true });
    const resizeObserver = new ResizeObserver(updateOverflowHint);
    resizeObserver.observe(tableWrap);
    if (tableWrap.firstElementChild) resizeObserver.observe(tableWrap.firstElementChild);

    return () => {
      tableWrap.removeEventListener("scroll", updateOverflowHint);
      resizeObserver.disconnect();
    };
  }, [filteredInvoices]);

  const totalRevenue = useMemo(
    () => invoices.reduce((s, i) => s + (parseFloat(i.total) || 0), 0),
    [invoices]
  );
  const totalCollected = useMemo(
    () => invoices.reduce((s, i) => s + (parseFloat(i.paid) || 0), 0),
    [invoices]
  );
  const totalOutstanding = useMemo(
    () => invoices.reduce((s, i) => s + (parseFloat(i.balance) || 0), 0),
    [invoices]
  );
  const overdueCount = useMemo(
    () => invoices.filter((i) => i.status === "overdue").length,
    [invoices]
  );

  // Export report to CSV/Excel and log in database
  const handleExportCSV = async () => {
    try {
      await logReportExport("invoices_excel_sheet", `Date range: ${dateRange}, Status: ${statusFilter}, Search: ${search}`);
    } catch (e) {
      console.warn("Audit log for export skipped:", e);
    }

    const headers = [
      "Invoice ID",
      "Patient Name",
      "Treating Doctor",
      "Issue Date",
      "Due Date",
      "Insurance",
      "Subtotal",
      "Tax",
      "Total",
      "Paid",
      "Balance",
      "Status",
    ];
    const rows = filteredInvoices.map((inv) => [
      inv.invoiceNo,
      inv.patientName,
      doctors.find((doctor) => doctor.id === inv.doctorId)?.name || "",
      inv.issueDate,
      inv.dueDate,
      inv.insurance || "",
      inv.subtotal,
      inv.tax,
      inv.total,
      inv.paid,
      inv.balance,
      inv.status,
    ]);
    downloadCsv(
      `Northline-Invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    );
  };

  // Create new invoice in DB
  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCreateError("");
    const fd = new FormData();
    fd.append("patientId", newPatientId);
    fd.append("doctorId", newDoctorId);
    fd.append("subtotal", newSubtotal);
    fd.append("includeVat", String(newIncludeVat));
    fd.append("dueDate", newDueDate);
    fd.append("insurance", newInsurance);
    fd.append("notes", newNotes);

    try {
      const res = await createInvoice(fd);
      if (res.ok && res.data) {
        setInvoices([res.data as Invoice, ...invoices]);
        setIsModalOpen(false);
        setNewDoctorId("");
        setNewNotes("");
        setNewIncludeVat(true);
      } else {
        setCreateError(res.error || "The invoice could not be created. Check the details and try again.");
      }
    } catch (err) {
      alert("Failed to create invoice: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  // Record payment in DB
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;
    const pmt = parseFloat(paymentAmount) || 0;
    if (pmt <= 0) return;

    setSubmitting(true);
    try {
      const res = await recordInvoicePayment(paymentModalInvoice.id, pmt, paymentMethod);
      if (res.ok && res.data) {
        setInvoices((prev) =>
          prev.map((inv) => (inv.id === paymentModalInvoice.id ? (res.data as Invoice) : inv))
        );
        setPaymentModalInvoice(null);
        setPaymentAmount("");
      }
    } catch (err) {
      alert("Failed to confirm payment: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  const openEditInvoice = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setEditError("");
    setEditValues({ patientId: invoice.patientId ?? "", doctorId: invoice.doctorId ?? "", invoiceNo: invoice.invoiceNo, issueDate: invoice.issueDate, dueDate: invoice.dueDate, subtotal: invoice.subtotal, discount: invoice.discount, tax: invoice.tax, status: invoice.status, insurance: invoice.insurance ?? "", insuranceClaim: invoice.insuranceClaim ?? "", notes: invoice.notes ?? "" });
  };

  const handleUpdateInvoice = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setEditSubmitting(true);
    setEditError("");
    try {
      const result = await updateInvoice(editingInvoice.id, new FormData(e.currentTarget));
      if (!result.ok || !result.data) {
        setEditError(result.error || "The invoice could not be saved. Check the details and try again.");
        return;
      }
      setInvoices((current) => current.map((invoice) => invoice.id === editingInvoice.id ? result.data as Invoice : invoice));
      setEditingInvoice(null);
    } catch {
      setEditError("The invoice could not be saved. Check your connection and try again.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handlePrintInvoice = (invoice: Invoice) => {
    setPrintingInvoice(invoice);
  };

  const handleDeleteInvoice = async (invoice: Invoice) => {
    if (!window.confirm(`Permanently delete invoice ${invoice.invoiceNo}? It will be removed from billing and analytics.`)) {
      return;
    }

    try {
      const result = await deleteInvoice(invoice.id);
      if (!result.ok) {
        window.alert(result.error || "The invoice could not be deleted.");
        return;
      }
      setInvoices((current) => current.filter((item) => item.id !== invoice.id));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "The invoice could not be deleted.");
    }
  };

  const printInvoiceNow = () => {
    document.body.classList.add("printing-invoice");
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("printing-invoice");
      setPrintingInvoice(null);
    }, { once: true });
    window.setTimeout(() => window.print(), 100);
  };

  return (
    <div className="invoices-wrap">
      <div className="page-header">
        <div>
          <div className="page-header-tag">
            <span>Billing &amp; Revenue Operations</span>
          </div>
          <h1>Invoices &amp; Payments</h1>
          <p className="page-header-sub">
            Patient billing, collections, payment plans, and insurance claims, with optional VAT
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={() => { setCreateError(""); setIsModalOpen(true); }} disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined}>
            <span>New invoice</span> <ArrowUpRight />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid kpi-grid-4" style={{ marginBottom: "1.5rem" }}>
        {[
          { label: "Total Billed", value: `EGP ${formatCurrency(totalRevenue)}`, sub: "All time invoices", isDanger: false },
          { label: "Total Collected", value: `EGP ${formatCurrency(totalCollected)}`, sub: "Confirmed payments", isDanger: false },
          { label: "Outstanding Balance", value: `EGP ${formatCurrency(totalOutstanding)}`, sub: "Receivables", isDanger: totalOutstanding > 0 },
          { label: "Overdue Invoices", value: String(overdueCount), sub: "Action required", isDanger: overdueCount > 0 },
        ].map((kpi) => (
          <div key={kpi.label} className={`kpi-card ${kpi.isDanger ? "kpi-card-danger" : ""}`}>
            <span className="kpi-label">{kpi.label}</span>
            <span className="kpi-value">{kpi.value}</span>
            <span style={{ fontSize: "0.75rem", color: "var(--clinic-muted)", marginTop: "0.2rem" }}>
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* Filter Bar with Search and Chips */}
      <div className="filter-bar">
        <input
          type="text"
          placeholder="Search by invoice #, patient, or insurer..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setInvoicePage(1);
          }}
          className="filter-search"
        />
        <div className="filter-chips">
          {STATUS_FILTERS.map((st) => (
            <button
              type="button"
              key={st}
              className={`filter-chip ${statusFilter === st ? "active" : ""}`}
              onClick={() => {
                setStatusFilter(st);
                setInvoicePage(1);
              }}
            >
              {st === "All" ? "All Invoices" : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="invoice-table-toolbar">
        <p className="invoice-table-count">
          Showing {firstVisibleInvoice}–{lastVisibleInvoice} of {filteredInvoices.length} invoices
        </p>
        <div className="invoice-table-controls">
          <label className="invoice-date-range-label" htmlFor="invoice-date-range">
            <span>Issue date</span>
            <select
              id="invoice-date-range"
              className="invoice-date-range-select"
              value={dateRange}
              onChange={(event) => {
                setDateRange(event.target.value as InvoiceDateRange);
                setInvoicePage(1);
              }}
            >
              <option value="last-week">Last week (7 days)</option>
              <option value="last-month">Last month (30 days)</option>
              <option value="all-time">All time</option>
            </select>
          </label>
          <button type="button" className="button button-secondary" onClick={handleExportCSV}>
            <span>Export to Excel</span>
          </button>
        </div>
      </div>
      <div
        ref={invoiceTableWrapRef}
        className={`table-wrap card invoice-table-wrap${showInvoiceOverflowHint ? " has-overflow-hint" : ""}`}
      >
        <table className="data-table invoice-data-table">
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Patient</th>
              <th>Treating doctor</th>
              <th>Issue date</th>
              <th>Due date</th>
              <th>Insurance</th>
              <th>Invoice total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleInvoices.map((inv) => (
              <tr key={inv.id}>
                <td data-label="Invoice #" style={{ fontWeight: 650, fontFamily: "var(--font-geist-mono)" }}>{inv.invoiceNo}</td>
                <td data-label="Patient" style={{ fontWeight: 600 }}>{inv.patientName}</td>
                <td data-label="Treating doctor">{doctors.find((doctor) => doctor.id === inv.doctorId)?.name ?? "—"}</td>
                <td data-label="Issue date">{formatDate(inv.issueDate)}</td>
                <td data-label="Due date">{formatDate(inv.dueDate)}</td>
                <td data-label="Insurance">
                  {inv.insurance ? (
                    <span className="insurance-pill">{inv.insurance}</span>
                  ) : (
                    <span style={{ color: "var(--clinic-muted)" }}>—</span>
                  )}
                </td>
                <td data-label="Invoice total" style={{ fontFamily: "var(--font-geist-mono)", fontWeight: 600 }}>EGP {formatCurrency(parseFloat(inv.total) || 0)}</td>
                <td data-label="Paid" style={{ fontFamily: "var(--font-geist-mono)", color: "var(--clinic-teal)", fontWeight: 600 }}>
                  EGP {formatCurrency(parseFloat(inv.paid) || 0)}
                </td>
                <td data-label="Remaining" style={{ fontFamily: "var(--font-geist-mono)", fontWeight: 700, color: parseFloat(inv.balance) > 0 ? "var(--clinic-danger)" : "inherit" }}>
                  EGP {formatCurrency(parseFloat(inv.balance) || 0)}
                </td>
                <td data-label="Status">
                  <span className={`badge badge-inv-${inv.status}`}>{inv.status}</span>
                </td>
                <td data-label="Actions">
                  <InvoiceRowActions
                    invoice={inv}
                    canWrite={canWrite}
                    onEdit={() => openEditInvoice(inv)}
                    onPrint={() => handlePrintInvoice(inv)}
                    onRecordPayment={() => {
                      setPaymentModalInvoice(inv);
                      setPaymentAmount(inv.balance);
                    }}
                    onDelete={() => void handleDeleteInvoice(inv)}
                  />
                </td>
              </tr>
            ))}
            {visibleInvoices.length === 0 && (
              <tr>
                <td colSpan={11} className="invoice-empty-state">No invoices match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filteredInvoices.length > INVOICE_PAGE_SIZE && (
        <nav className="invoice-pagination" aria-label="Invoice table pages">
          <button
            type="button"
            className="button button-secondary"
            disabled={currentInvoicePage === 1}
            onClick={() => setInvoicePage((page) => Math.max(1, page - 1))}
          >
            Previous
          </button>
          <span aria-live="polite">Page {currentInvoicePage} of {totalInvoicePages}</span>
          <button
            type="button"
            className="button button-secondary"
            disabled={currentInvoicePage === totalInvoicePages}
            onClick={() => setInvoicePage((page) => Math.min(totalInvoicePages, page + 1))}
          >
            Next
          </button>
        </nav>
      )}

      {/* New Invoice Modal */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Revenue &amp; Billing</span>
                <h2>Generate New Invoice</h2>
                <p>Create an invoice with optional 14% VAT</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-field">
                  <label>
                    Select Patient
                    <span className="modal-field-hint">Account holder</span>
                  </label>
                  <select
                    value={newPatientId}
                    onChange={(e) => setNewPatientId(e.target.value)}
                    className="modal-select"
                    required
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="modal-field">
                  <label htmlFor="new-invoice-doctor">
                    Treating doctor
                    <span className="modal-field-hint">Optional · used for commission analytics and payroll</span>
                  </label>
                  <select
                    id="new-invoice-doctor"
                    value={newDoctorId}
                    onChange={(e) => setNewDoctorId(e.target.value)}
                    className="modal-select"
                  >
                    <option value="">Not assigned</option>
                    {doctors.filter((doctor) => doctor.active).map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
                    ))}
                  </select>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Subtotal (EGP)
                      <span className="modal-field-hint">Before VAT</span>
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="e.g. 3500"
                      value={newSubtotal}
                      onChange={(e) => setNewSubtotal(e.target.value)}
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Payment Due Date
                      <span className="modal-field-hint">Settlement deadline</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={newDueDate}
                      onChange={(e) => setNewDueDate(e.target.value)}
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-info-banner">
                  <span>
                    Invoice preview: Subtotal <strong>EGP {formatCurrency(newSubtotalAmount)}</strong>
                    {newIncludeVat
                      ? <> + {14}% VAT (<strong>EGP {formatCurrency(newTaxAmount)}</strong>)</>
                      : " · VAT not applied"}
                    {" "} = Total <strong>EGP {formatCurrency(newInvoiceTotal)}</strong>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={newIncludeVat}
                    aria-label={`Add ${14}% VAT`}
                    className="modal-vat-switch"
                    onClick={() => setNewIncludeVat((current) => !current)}
                  >
                    <span aria-hidden="true">{14}% VAT</span>
                    <span aria-hidden="true" className={`toggle-switch ${newIncludeVat ? "toggle-on" : ""}`} />
                  </button>
                </div>

                <div className="modal-field">
                  <label>
                    Insurance Provider
                    <span className="modal-field-hint">Optional third-party payer</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AXA Egypt, Bupa, GlobeMed, MetLife"
                    value={newInsurance}
                    onChange={(e) => setNewInsurance(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-field">
                  <label>
                    Invoice Notes &amp; Payment Terms
                    <span className="modal-field-hint">Displayed on printed receipt</span>
                  </label>
                  <textarea
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="modal-textarea"
                    rows={2}
                    placeholder="InstaPay transfer reference, installment breakdown, or discount note..."
                  />
                </div>
                {createError && <p role="alert" style={{ color: "var(--clinic-danger)", margin: 0 }}>{createError}</p>}
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : "Create Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Payment Modal */}
      {paymentModalInvoice && (
        <div className="modal-backdrop" onClick={() => setPaymentModalInvoice(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Payment Collection</span>
                <h2>Record Payment for {paymentModalInvoice.invoiceNo}</h2>
                <p>Register transaction and deduct from remaining invoice balance</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPaymentModalInvoice(null)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleRecordPayment} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-info-banner">
                  <span>Patient: <strong>{paymentModalInvoice.patientName}</strong> · Outstanding Balance: <strong>EGP {formatCurrency(parseFloat(paymentModalInvoice.balance) || 0)}</strong></span>
                </div>

                <div className="modal-field">
                  <label>
                    Amount Received (EGP)
                    <span className="modal-field-hint">Direct deposit</span>
                  </label>
                  <input
                    type="number"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-field">
                  <label>
                    Payment Method
                    <span className="modal-field-hint">Channel</span>
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="modal-select"
                  >
                    <option>Cash</option>
                    <option>Credit / Debit Card</option>
                    <option>Bank Transfer</option>
                    <option>InstaPay</option>
                    <option>Insurance Direct Pay</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setPaymentModalInvoice(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : "Confirm & Save to DB"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingInvoice && (
        <div className="modal-backdrop" onClick={() => !editSubmitting && setEditingInvoice(null)}>
          <div className="modal-card modal-card-lg" role="dialog" aria-modal="true" aria-labelledby="edit-invoice-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles"><span className="modal-category-badge">Invoice record</span><h2 id="edit-invoice-title">Edit invoice</h2><p>Update billing details while keeping recorded payments intact.</p></div>
              <button type="button" className="modal-close-btn" onClick={() => setEditingInvoice(null)} aria-label="Close dialog" disabled={editSubmitting}>×</button>
            </div>
            <form onSubmit={handleUpdateInvoice} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-field"><label htmlFor="edit-invoice-patient">Patient</label><select id="edit-invoice-patient" name="patientId" className="modal-select" value={editValues.patientId} onChange={(e) => setEditValues({ ...editValues, patientId: e.target.value })}>
                  <option value="">No linked patient</option>
                  {editingInvoice.patientId && !patients.some((patient) => patient.id === editingInvoice.patientId) && <option value={editingInvoice.patientId}>{editingInvoice.patientName} (archived)</option>}
                  {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
                </select></div>
                <div className="modal-field"><label htmlFor="edit-invoice-doctor">Treating doctor <span className="modal-field-hint">Optional · used for commission analytics and payroll</span></label><select id="edit-invoice-doctor" name="doctorId" className="modal-select" value={editValues.doctorId} onChange={(e) => setEditValues({ ...editValues, doctorId: e.target.value })}>
                  <option value="">Not assigned</option>
                  {doctors.filter((doctor) => doctor.active || doctor.id === editValues.doctorId).map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}{doctor.active ? "" : " (inactive)"}</option>)}
                </select></div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-invoice-no">Invoice number</label><input id="edit-invoice-no" name="invoiceNo" required className="modal-input" value={editValues.invoiceNo} onChange={(e) => setEditValues({ ...editValues, invoiceNo: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-invoice-status">Status</label><select id="edit-invoice-status" name="status" className="modal-select" value={editValues.status} onChange={(e) => setEditValues({ ...editValues, status: e.target.value })}>{[...new Set(["draft", "issued", "partial", "paid", "overdue", editValues.status])].map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}</select></div>
                </div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-issue-date">Issue date</label><input id="edit-issue-date" name="issueDate" type="date" required className="modal-input" value={editValues.issueDate} onChange={(e) => setEditValues({ ...editValues, issueDate: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-due-date">Due date</label><input id="edit-due-date" name="dueDate" type="date" required className="modal-input" value={editValues.dueDate} onChange={(e) => setEditValues({ ...editValues, dueDate: e.target.value })} /></div>
                </div>
                <div className="modal-grid-3">
                  <div className="modal-field"><label htmlFor="edit-subtotal">Subtotal (EGP)</label><input id="edit-subtotal" name="subtotal" type="number" min="0" step="0.01" required className="modal-input" value={editValues.subtotal} onChange={(e) => setEditValues({ ...editValues, subtotal: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-discount">Discount (EGP)</label><input id="edit-discount" name="discount" type="number" min="0" step="0.01" required className="modal-input" value={editValues.discount} onChange={(e) => setEditValues({ ...editValues, discount: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-tax">Tax (EGP)</label><input id="edit-tax" name="tax" type="number" min="0" step="0.01" required className="modal-input" value={editValues.tax} onChange={(e) => setEditValues({ ...editValues, tax: e.target.value })} /></div>
                </div>
                <div className="modal-info-banner"><span>Total after discount and tax: <strong>EGP {formatCurrency(Math.max(0, (Number(editValues.subtotal) || 0) - (Number(editValues.discount) || 0) + (Number(editValues.tax) || 0)))}</strong></span></div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-insurance">Insurance provider</label><input id="edit-insurance" name="insurance" className="modal-input" value={editValues.insurance} onChange={(e) => setEditValues({ ...editValues, insurance: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-insurance-claim">Insurance claim reference</label><input id="edit-insurance-claim" name="insuranceClaim" className="modal-input" value={editValues.insuranceClaim} onChange={(e) => setEditValues({ ...editValues, insuranceClaim: e.target.value })} /></div>
                </div>
                <div className="modal-field"><label htmlFor="edit-invoice-notes">Invoice notes and payment terms</label><textarea id="edit-invoice-notes" name="notes" rows={3} className="modal-textarea" value={editValues.notes} onChange={(e) => setEditValues({ ...editValues, notes: e.target.value })} /></div>
                {editError && <p role="alert" style={{ color: "var(--clinic-danger, #b42318)", margin: 0 }}>{editError}</p>}
              </div>
              <div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setEditingInvoice(null)} disabled={editSubmitting}>Cancel</button><button type="submit" className="button button-primary" disabled={editSubmitting}>{editSubmitting ? "Saving changes…" : "Save changes"}</button></div>
            </form>
          </div>
        </div>
      )}

      {printingInvoice && createPortal(
        <div className="invoice-preview-overlay" role="dialog" aria-modal="true" aria-label={`Invoice ${printingInvoice.invoiceNo} preview`} onClick={() => setPrintingInvoice(null)}>
          <div className="invoice-preview-shell" onClick={(e) => e.stopPropagation()}>
            <div className="invoice-preview-actions"><button type="button" className="button button-secondary" onClick={() => setPrintingInvoice(null)}>Close</button><button type="button" className="button button-primary" onClick={printInvoiceNow}>Print invoice</button></div>
        <article className="invoice-print-area" aria-label={`Printable invoice ${printingInvoice.invoiceNo}`}>
          <header className="invoice-print-header">
            <div className="invoice-brand"><span className="invoice-brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M12 7c-4 0-7 3.3-7 8 0 6 3.4 8.4 4.2 13.3.6 3.3 1.8 5.7 3.7 5.7 2.3 0 2.8-5.4 7.1-5.4s4.8 5.4 7.1 5.4c1.9 0 3.1-2.4 3.7-5.7C31.6 23.4 35 21 35 15c0-4.7-3-8-7-8-3.7 0-5.7 2.3-10 2.3S15.7 7 12 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M15 16h10M20 11v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></span><div><p>{clinicName}</p><h1>Invoice</h1></div></div>
            <div className="invoice-print-number"><span>Invoice number</span><strong>{printingInvoice.invoiceNo}</strong><span className={`badge badge-inv-${printingInvoice.status}`}>{printingInvoice.status}</span></div>
          </header>
          <section className="invoice-print-grid">
            <div><h2>Bill to</h2><p>{printingInvoice.patientName}</p><p>{printingInvoice.patientId || "Patient record not linked"}</p><p>Treating doctor: {doctors.find((doctor) => doctor.id === printingInvoice.doctorId)?.name || "Not assigned"}</p></div>
            <div><h2>Invoice dates</h2><p>Issued: {formatDate(printingInvoice.issueDate)}</p><p>Due: {formatDate(printingInvoice.dueDate)}</p></div>
          </section>
          <section className="invoice-print-grid">
            <div><h2>Insurance</h2><p>{printingInvoice.insurance || "No insurance provider"}</p>{printingInvoice.insuranceClaim && <p>Claim reference: {printingInvoice.insuranceClaim}</p>}</div>
            <div><h2>Payment</h2><p>Method: {printingInvoice.paymentMethod || "—"}</p><p>Paid: EGP {formatCurrency(Number(printingInvoice.paid) || 0)}</p></div>
          </section>
          <table className="invoice-print-totals"><tbody>
            <tr><th>Subtotal</th><td>EGP {formatCurrency(Number(printingInvoice.subtotal) || 0)}</td></tr>
            <tr><th>Discount</th><td>EGP {formatCurrency(Number(printingInvoice.discount) || 0)}</td></tr>
            <tr><th>Tax</th><td>EGP {formatCurrency(Number(printingInvoice.tax) || 0)}</td></tr>
            <tr className="invoice-print-grand-total"><th>Total</th><td>EGP {formatCurrency(Number(printingInvoice.total) || 0)}</td></tr>
            <tr><th>Balance due</th><td>EGP {formatCurrency(Number(printingInvoice.balance) || 0)}</td></tr>
          </tbody></table>
          {printingInvoice.notes && <section className="invoice-print-notes"><h2>Notes and payment terms</h2><p>{printingInvoice.notes}</p></section>}
          <footer>Printed {fmtDateTime(new Date())}</footer>
        </article>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
