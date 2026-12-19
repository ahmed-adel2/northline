"use client";

import { useState, useMemo } from "react";
import { addDays, downloadCsv, formatCurrency, fmtDate as formatDate, todayISO } from "@/lib/format";
import { ArrowUpRight } from "@/components/icons";
import { useScrollEdge } from "@/lib/use-scroll-edge";
import { createLabOrder, updateLabStatus } from "./actions";
import { LabOrder } from "@/db";

const statusOrder = ["sent", "in-production", "shipped", "received", "delivered"];
const labStatuses = ["sent", "in-production", "shipped", "received", "delivered", "rejected"];
const LAB_PAGE_SIZE = 10;

type LabDateRange = "last-week" | "last-month" | "all-time";

export function LabsClient({
  initialOrders,
  patients,
  doctors,
  canWrite,
}: {
  initialOrders: LabOrder[];
  patients: Array<{ id: string; name: string }>;
  doctors: Array<{ id: string; name: string }>;
  canWrite: boolean;
}) {
  const [orders, setOrders] = useState<LabOrder[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<LabDateRange>("all-time");
  const [page, setPage] = useState(1);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // New order form state
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || "");
  const [newDoctorId, setNewDoctorId] = useState(doctors[0]?.id || "");
  const [newLabName, setNewLabName] = useState("Cairo Ceramics Lab");
  const [newWorkType, setNewWorkType] = useState("Zirconia Crown");
  const [newTooth, setNewTooth] = useState("16");
  const [newExpectedDate, setNewExpectedDate] = useState("2026-12-10");
  const [newCost, setNewCost] = useState("1200");
  const [newNotes, setNewNotes] = useState("");

  const filteredOrders = useMemo(() => {
    const today = todayISO();
    const cutoff = dateRange === "last-week"
      ? addDays(today, -6)
      : dateRange === "last-month"
        ? addDays(today, -29)
        : null;
    const query = search.trim().toLowerCase();

    return orders.filter((o) => {
      const matchesSearch = !query || [
        o.orderNo,
        o.patientName,
        o.labName,
        o.workType,
        o.tooth ?? "",
      ].some((value) => value.toLowerCase().includes(query));
      const matchesDate = cutoff === null || (o.sentDate >= cutoff && o.sentDate <= today);
      return matchesSearch && matchesDate;
    });
  }, [orders, search, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / LAB_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * LAB_PAGE_SIZE,
    currentPage * LAB_PAGE_SIZE,
  );
  const firstVisibleOrder = filteredOrders.length === 0 ? 0 : (currentPage - 1) * LAB_PAGE_SIZE + 1;
  const lastVisibleOrder = Math.min(currentPage * LAB_PAGE_SIZE, filteredOrders.length);

  const inProgress = useMemo(() => orders.filter((l) => !["delivered", "rejected"].includes(l.status)), [orders]);
  const completed = useMemo(() => orders.filter((l) => ["delivered", "rejected"].includes(l.status)), [orders]);
  const totalSpend = useMemo(() => orders.reduce((s, l) => s + (parseFloat(l.cost) || 0), 0), [orders]);
  const visibleInProgress = paginatedOrders.filter((order) => !["delivered", "rejected"].includes(order.status));

  const { wrapRef: tableWrapRef, scrollEdge: tableScrollEdge } = useScrollEdge(
    paginatedOrders.length,
    "none",
    { onlyEnd: true },
  );

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setUpdatingStatusId(orderId);
    try {
      const res = await updateLabStatus(orderId, nextStatus);
      if (!res.ok || !res.data) {
        alert(res.error ?? "Unable to update lab order status.");
        return;
      }

      const updatedOrder = res.data;
      setOrders((prev) => prev.map((order) => order.id === orderId ? updatedOrder : order));
    } catch (err) {
      alert("Failed to update order status: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const exportOrders = () => {
    downloadCsv(
      `Northline-Lab-Orders-${dateRange}-${todayISO()}.csv`,
      ["Order ID", "Patient", "Laboratory", "Work type", "Tooth", "Sent date", "Expected date", "Received date", "Fee (EGP)", "Status", "Notes"],
      filteredOrders.map((order) => [
        order.orderNo,
        order.patientName,
        order.labName,
        order.workType,
        order.tooth,
        order.sentDate,
        order.expectedDate,
        order.receivedDate,
        order.cost,
        order.status,
        order.notes,
      ]),
    );
  };

  // Create Order in DB
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const fd = new FormData();
    fd.append("patientId", newPatientId);
    fd.append("doctorId", newDoctorId);
    fd.append("labName", newLabName);
    fd.append("workType", newWorkType);
    fd.append("tooth", newTooth);
    fd.append("expectedDate", newExpectedDate);
    fd.append("cost", newCost);
    fd.append("notes", newNotes);

    try {
      const res = await createLabOrder(fd);
      if (res.ok && res.data) {
        setOrders([res.data as LabOrder, ...orders]);
        setPage(1);
        setIsModalOpen(false);
        setNewNotes("");
      }
    } catch (err) {
      alert("Failed to create lab order: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="labs-wrap">
      <div className="page-header">
        <div>
          <div className="page-header-tag">
            <span>Dental Laboratory Tracking</span>
          </div>
          <h1>Lab Work Orders</h1>
          <p className="page-header-sub">{orders.length} total orders · {inProgress.length} active in fabrication · Synced to database</p>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={() => setIsModalOpen(true)} disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined}>
            <span>New lab order</span> <ArrowUpRight />
          </button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="kpi-grid kpi-grid-4" style={{ marginBottom: "1.5rem" }}>
        {[
          { label: "Total orders", value: String(orders.length) },
          { label: "In production", value: String(orders.filter((l) => l.status === "in-production").length) },
          { label: "Completed / delivered", value: String(completed.length) },
          { label: "Total lab spend", value: `EGP ${formatCurrency(totalSpend)}` },
        ].map((kpi) => (
          <div key={kpi.label} className="kpi-card">
            <span className="kpi-label">{kpi.label}</span>
            <span className="kpi-value">{kpi.value}</span>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="filter-bar labs-filter-bar">
        <label className="labs-search-control">
          <span>Search orders</span>
          <input
            type="text"
            placeholder="Order ID, patient, lab partner, work type, or tooth..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="filter-search"
          />
        </label>
        <label className="labs-date-control">
          <span>Sent within</span>
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as LabDateRange);
              setPage(1);
            }}
            className="labs-date-select"
          >
            <option value="last-week">Last week</option>
            <option value="last-month">Last month</option>
            <option value="all-time">All time</option>
          </select>
        </label>
        <button
          type="button"
          className="button button-secondary labs-export-button"
          onClick={exportOrders}
          disabled={filteredOrders.length === 0}
          title={filteredOrders.length === 0 ? "No matching orders to export" : `Export ${filteredOrders.length} matching orders`}
        >
          Export to Excel
        </button>
      </div>

      {/* Orders Table */}
      <div className="table-wrap card labs-orders-wrap" data-scroll-edge={tableScrollEdge} ref={tableWrapRef} role="region" aria-label="Laboratory work orders table. Scroll horizontally to see all details." tabIndex={0}>
        <table className="data-table labs-orders-table" aria-label="Laboratory work orders">
          <thead>
            <tr>
              <th scope="col">Order ID</th>
              <th scope="col">Patient</th>
              <th scope="col">Restoration / Work Type</th>
              <th scope="col">Tooth</th>
              <th scope="col">Laboratory</th>
              <th scope="col">Sent date</th>
              <th scope="col">Expected</th>
              <th scope="col">Fee</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {paginatedOrders.length === 0 && (
              <tr>
                <td colSpan={9} className="labs-empty-state">
                  No lab orders match this search and timeframe.
                </td>
              </tr>
            )}
            {paginatedOrders.map((o) => {
              return (
                <tr key={o.id}>
                  <td data-label="Order ID" className="labs-order-id">{o.orderNo}</td>
                  <td data-label="Patient" className="labs-order-patient">{o.patientName}</td>
                  <td data-label="Restoration / work type">{o.workType}</td>
                  <td data-label="Tooth">{o.tooth ? <span className="tooth-badge">{o.tooth}</span> : "—"}</td>
                  <td data-label="Laboratory">{o.labName}</td>
                  <td data-label="Sent date">{formatDate(o.sentDate)}</td>
                  <td data-label="Expected">{formatDate(o.expectedDate)}</td>
                  <td data-label="Fee" className="labs-order-fee">EGP {formatCurrency(parseFloat(o.cost) || 0)}</td>
                  <td data-label="Status">
                    <select
                      className={`badge badge-${o.status} labs-order-status`}
                      value={o.status}
                      disabled={!canWrite || updatingStatusId === o.id}
                      title={!canWrite ? "Read-only access" : "Adjust order status"}
                      onChange={(e) => handleStatusChange(o.id, e.target.value)}
                      aria-label={`Change status for ${o.orderNo}`}
                    >
                      {labStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("-", " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <nav className="treatment-plan-pagination labs-pagination" aria-label="Lab order pages">
        <span>
          {filteredOrders.length === 0
            ? "No matching orders"
            : `Showing ${firstVisibleOrder}–${lastVisibleOrder} of ${filteredOrders.length} orders`}
        </span>
        <div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span>Page {currentPage} of {totalPages}</span>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      </nav>

      {/* Active Lifecycle Tracker Widget */}
      {visibleInProgress.length > 0 && (
        <section style={{ marginTop: "1.75rem" }}>
          <h2 className="section-heading">Active Orders Fabrication Pipeline</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {visibleInProgress.map((order) => {
              const currIdx = statusOrder.indexOf(order.status);
              return (
                <div key={order.id} className="card" style={{ padding: "1.25rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}>
                    <div>
                      <span style={{ fontWeight: 700, marginRight: "0.5rem" }}>{order.orderNo}</span>
                      <span style={{ color: "var(--clinic-muted)" }}>{order.patientName} · {order.workType} ({order.labName})</span>
                    </div>
                    <span className={`badge badge-${order.status}`}>{order.status}</span>
                  </div>

                  <div className="lab-lifecycle">
                    {statusOrder.map((stepName, sIdx) => {
                      const isDone = currIdx > sIdx;
                      const isCurrent = currIdx === sIdx;
                      return (
                        <div
                          key={stepName}
                          className={`lifecycle-step ${isDone ? "lifecycle-done" : isCurrent ? "lifecycle-current" : ""}`}
                        >
                          <span className="lifecycle-dot" />
                          <span className="lifecycle-label">{stepName}</span>
                          {sIdx < statusOrder.length - 1 && (
                            <span className={`lifecycle-line ${isDone ? "lifecycle-line-done" : ""}`} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* New Lab Order Modal */}
      {canWrite && isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Laboratory Prescription</span>
                <h2>New Lab Work Order</h2>
                <p>Send prosthesis, crown, or orthodontic appliance for fabrication</p>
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
            <form onSubmit={handleCreateOrder} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Patient
                      <span className="modal-field-hint">Required</span>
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
                    <label>
                      Dentist
                      <span className="modal-field-hint">Prescriber</span>
                    </label>
                    <select
                      value={newDoctorId}
                      onChange={(e) => setNewDoctorId(e.target.value)}
                      className="modal-select"
                      required
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Laboratory Partner
                      <span className="modal-field-hint">Fabricator</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Dental Lab, Cairo Dental Lab"
                      value={newLabName}
                      onChange={(e) => setNewLabName(e.target.value)}
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Work / Restoration Type
                      <span className="modal-field-hint">e.g. Zirconia Crown</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. E-Max Veneer, Zirconia Crown"
                      value={newWorkType}
                      onChange={(e) => setNewWorkType(e.target.value)}
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Tooth # (FDI)
                      <span className="modal-field-hint">Location</span>
                    </label>
                    <input
                      type="text"
                      value={newTooth}
                      onChange={(e) => setNewTooth(e.target.value)}
                      placeholder="e.g. 21, 22 or Arch"
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Lab Cost (EGP)
                      <span className="modal-field-hint">Lab expense</span>
                    </label>
                    <input
                      type="number"
                      value={newCost}
                      onChange={(e) => setNewCost(e.target.value)}
                      placeholder="e.g. 1800"
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-field">
                  <label>
                    Expected Delivery Date
                    <span className="modal-field-hint">Fit appointment target</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newExpectedDate}
                    onChange={(e) => setNewExpectedDate(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-field">
                  <label>
                    Fabrication Instructions &amp; Shade
                    <span className="modal-field-hint">Color guide &amp; margin specs</span>
                  </label>
                  <textarea
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="modal-textarea"
                    rows={2}
                    placeholder="Shade guide (e.g. VITA A2), margin preparation, translucency gradient..."
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : "Submit to Lab"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
