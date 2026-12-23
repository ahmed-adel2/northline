"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AnalyticsData, AnalyticsRange } from "@/lib/analytics";
import { formatCurrency } from "@/lib/format";
import { ExportAnalyticsButton } from "@/components/internal/export-analytics-button";

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "all", label: "All History" },
];

export function AnalyticsClient({ data }: { data: AnalyticsData }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedKey, setSelectedKey] = useState<string | null>(
    data.buckets.length > 0 ? data.buckets[data.buckets.length - 1].key : null,
  );

  const maxFinancialValue = Math.max(
    1,
    ...data.buckets.flatMap((bucket) => [bucket.billed, bucket.expenses]),
  );
  const activeBucket =
    data.buckets.find((b) => b.key === selectedKey) ??
    data.buckets[data.buckets.length - 1] ??
    null;

  const handleRangeChange = (nextRange: AnalyticsRange) => {
    if (nextRange === data.range) return;
    startTransition(() => {
      router.push(`/analytics?range=${nextRange}`, { scroll: false });
    });
  };

  return (
    <div className={`analytics-wrap${isPending ? " analytics-loading" : ""}`}>
      {/* ── Page Header ───────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1>Practice Analytics</h1>
          <p className="page-header-sub">
            Recorded billing, patient payments, insurer approvals, reimbursements and expenses · {data.periodLabel}
          </p>
        </div>
        <div className="header-actions">
          <ExportAnalyticsButton
            range={data.range}
            periodLabel={data.periodLabel}
            buckets={data.buckets}
          />
        </div>
      </div>

      {/* ── Timeframe Selector ────────────────────────────── */}
      <div
        className="analytics-range-bar"
        role="tablist"
        aria-label="Analytics timeframe"
      >
        {RANGE_OPTIONS.map((opt) => {
          const isActive = data.range === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={isPending}
              onClick={() => handleRangeChange(opt.value)}
              className={`analytics-range-pill${isActive ? " is-active" : ""}`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* ── KPI Strip ─────────────────────────────────────── */}
      <div className="kpi-grid kpi-grid-4">
        {[
          {
            label: "Total billed",
            value: `EGP ${formatCurrency(data.totalBilled)}`,
            trend: "up" as const,
            sub: "Non-draft, non-voided invoices",
          },
          {
            label: "Patient payments",
            value: `EGP ${formatCurrency(data.totalPatientPaid)}`,
            trend: "up" as const,
            sub: "Invoice payment totals by issue period",
          },
          {
            label: "Insurer approved",
            value: `EGP ${formatCurrency(data.totalApproved)}`,
            trend: "neutral" as const,
            sub: "Approved claims; not cash received",
          },
          {
            label: "Insurer reimbursed",
            value: `EGP ${formatCurrency(data.totalReimbursed)}`,
            trend: "neutral" as const,
            sub: "Actual receipts recorded in the ledger",
          },
        ].map((kpi) => (
          <div key={kpi.label} className="kpi-card">
            <span className="kpi-label">{kpi.label}</span>
            <span
              className={`kpi-value kpi-trend-${kpi.trend}`}
              style={{ fontSize: "1.4rem" }}
            >
              {kpi.value}
            </span>
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--clinic-muted)",
                marginTop: "0.15rem",
              }}
            >
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* ── Charts Grid ───────────────────────────────────── */}
      <div className="dashboard-grid dashboard-grid-3 analytics-grid">
        {/* Billed versus recorded expense chart */}
        <section className="card analytics-chart-card">
          <div className="card-header">
            <h2>Billed vs recorded expenses</h2>
            <span style={{ fontSize: "0.75rem", color: "var(--clinic-muted)" }}>
              {data.periodLabel}
            </span>
          </div>

          <div className="chart-wrap">
            {data.buckets.length === 0 ? (
              <p style={{ color: "var(--clinic-muted)", fontSize: "0.875rem", padding: "2rem 0", textAlign: "center" }}>
                No financial records found for {data.periodLabel.toLowerCase()}.
              </p>
            ) : (
              <>
                {activeBucket && (
                  <div className="chart-inspector" aria-live="polite">
                    <span className="chart-inspector-period">{activeBucket.label}</span>
                    <div className="chart-inspector-metrics">
                      <span>Billed: <strong>EGP {formatCurrency(activeBucket.billed)}</strong></span>
                      <span>Patient paid: <strong>EGP {formatCurrency(activeBucket.patientPaid)}</strong></span>
                      <span>Approved: <strong>EGP {formatCurrency(activeBucket.approved)}</strong></span>
                      <span>Reimbursed: <strong>EGP {formatCurrency(activeBucket.reimbursed)}</strong></span>
                      <span>Expenses: <strong>EGP {formatCurrency(activeBucket.expenses)}</strong></span>
                    </div>
                  </div>
                )}

                <div
                  className="bar-chart"
                  role="img"
                  aria-label={`${data.periodLabel} billed versus recorded expenses chart`}
                >
                  {data.buckets.map((b, idx) => {
                    const isSelected = activeBucket?.key === b.key;
                    const billedHeight = Math.max(4, Math.round((b.billed / maxFinancialValue) * 150));
                    const expHeight = Math.max(4, Math.round((b.expenses / maxFinancialValue) * 150));

                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setSelectedKey(b.key)}
                        className={`bar-group${isSelected ? " is-selected" : ""}`}
                        aria-label={`${b.label}: billed EGP ${formatCurrency(b.billed)}, recorded expenses EGP ${formatCurrency(b.expenses)}`}
                        aria-pressed={isSelected}
                      >
                        <div className="bar-pair">
                          <div
                            className="bar bar-revenue"
                            style={{
                              height: `${billedHeight}px`,
                              animationDelay: `${Math.min(idx * 35, 350)}ms`,
                            }}
                          />
                          <div
                            className="bar bar-expenses"
                            style={{
                              height: `${expHeight}px`,
                              animationDelay: `${Math.min(idx * 35 + 40, 390)}ms`,
                            }}
                          />
                        </div>
                        <span className="bar-label">{b.label}</span>
                        <span className="bar-value">EGP {formatCurrency(b.billed)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="chart-legend">
                  <span className="legend-item">
                    <span className="legend-dot" style={{ background: "var(--clinic-teal)" }} />
                    Billed
                  </span>
                  <span className="legend-item">
                    <span className="legend-dot" style={{ background: "var(--clinic-hairline)" }} />
                    Recorded expenses
                  </span>
                  <span className="legend-hint">Tap a bar for details</span>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Appointment status breakdown + top procedures */}
        <section className="card">
          <div className="card-header">
            <h2>Appointment status</h2>
          </div>
          <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            {[
              {
                label: "Scheduled",
                count: data.appointmentStats.scheduled,
                color: "var(--clinic-muted)",
              },
              {
                label: "Confirmed",
                count: data.appointmentStats.confirmed,
                color: "var(--clinic-teal)",
              },
              {
                label: "Checked-in",
                count: data.appointmentStats.checkedIn,
                color: "var(--clinic-teal)",
              },
              {
                label: "In progress",
                count: data.appointmentStats.inProgress,
                color: "var(--clinic-teal)",
              },
              {
                label: "Completed",
                count: data.appointmentStats.completed,
                color: "var(--clinic-success)",
              },
              {
                label: "No-show",
                count: data.appointmentStats.noShow,
                color: "var(--clinic-warning)",
              },
              {
                label: "Cancelled",
                count: data.appointmentStats.cancelled,
                color: "var(--clinic-danger)",
              },
            ].map((seg) => (
              <div key={seg.label}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "0.35rem",
                    fontSize: "0.82rem",
                  }}
                >
                  <span style={{ color: "var(--clinic-muted)", fontWeight: 600 }}>
                    {seg.label}
                  </span>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                    {seg.count} / {data.appointmentStats.total}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: data.appointmentStats.total === 0 ? 0 : (seg.count / data.appointmentStats.total) * 100,
                      background: seg.color,
                    }}
                  />
                </div>
              </div>
            ))}

            {/* Top procedures */}
            <div
              style={{
                borderTop: "1px solid var(--clinic-hairline)",
                paddingTop: "1rem",
                marginTop: "0.5rem",
              }}
            >
              <h3
                style={{
                  margin: "0 0 0.75rem",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  color: "var(--clinic-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                Top procedures by revenue
              </h3>
              {data.topProcedures.length === 0 ? (
                <p style={{ color: "var(--clinic-muted)", fontSize: "0.82rem" }}>
                  No appointments in {data.periodLabel.toLowerCase()}.
                </p>
              ) : (
                data.topProcedures.map((item) => (
                  <div
                    key={item.procedure}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.4rem 0",
                      borderBottom: "1px solid var(--clinic-hairline-soft)",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: "75%",
                      }}
                    >
                      {item.procedure} ({item.count})
                    </span>
                    <span className="badge badge-active">
                      EGP {formatCurrency(item.revenue)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Financial activity table */}
        <section className="card analytics-table-card">
          <div className="card-header">
            <h2>Performance breakdown</h2>
            <span style={{ fontSize: "0.75rem", color: "var(--clinic-muted)" }}>
              {data.periodLabel} · {data.buckets.length} periods
            </span>
          </div>
          <div className="table-wrap" style={{ margin: 0, border: "none", borderRadius: 0 }}>
            <table className="data-table" aria-label="Billing, payments, approvals and expenses by period">
              <thead>
                <tr>
                  <th scope="col">Period</th>
                  <th scope="col" style={{ textAlign: "right" }}>Billed</th>
                  <th scope="col" style={{ textAlign: "right" }}>Patient paid</th>
                  <th scope="col" style={{ textAlign: "right" }}>Insurer approved</th>
                  <th scope="col" style={{ textAlign: "right" }}>Insurer reimbursed</th>
                  <th scope="col" style={{ textAlign: "right" }}>Expenses</th>
                  <th scope="col" style={{ textAlign: "right" }}>Net recorded cash</th>
                </tr>
              </thead>
              <tbody>
                {data.buckets.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--clinic-muted)", padding: "1.5rem" }}>
                      No data available for {data.periodLabel.toLowerCase()}.
                    </td>
                  </tr>
                ) : (
                  data.buckets.map((b) => {
                    const net = b.patientPaid + b.reimbursed - b.expenses;
                    return (
                      <tr key={b.key}>
                        <td style={{ fontWeight: 600 }}>{b.key === "undated" ? "Approval date not recorded" : b.label}</td>
                        <td className="numeric" style={{ textAlign: "right" }}>
                          EGP {formatCurrency(b.billed)}
                        </td>
                        <td className="numeric" style={{ textAlign: "right" }}>EGP {formatCurrency(b.patientPaid)}</td>
                        <td className="numeric" style={{ textAlign: "right" }}>EGP {formatCurrency(b.approved)}</td>
                        <td className="numeric" style={{ textAlign: "right", color: "var(--clinic-success)" }}>EGP {formatCurrency(b.reimbursed)}</td>
                        <td
                          className="numeric"
                          style={{ textAlign: "right", color: "var(--clinic-muted)" }}
                        >
                          EGP {formatCurrency(b.expenses)}
                        </td>
                        <td className="numeric" style={{ textAlign: "right", color: net >= 0 ? "var(--clinic-success)" : "var(--clinic-danger)", fontWeight: 700 }}>
                          EGP {formatCurrency(net)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="card analytics-table-card">
        <div className="card-header">
          <div>
            <h2>Doctor commission shares</h2>
            <p style={{ margin: "0.25rem 0 0", color: "var(--clinic-muted)", fontSize: "0.78rem" }}>
              Doctor share is calculated from confirmed paid invoices only; unpaid amounts stay in pending until paid.
            </p>
          </div>
          <span style={{ fontSize: "0.75rem", color: "var(--clinic-muted)" }}>{data.periodLabel}</span>
        </div>
        <div className="table-wrap" style={{ margin: 0, border: "none", borderRadius: 0 }}>
          <table className="data-table" aria-label="Doctor commission shares">
            <thead>
              <tr>
                <th scope="col">Doctor</th>
                <th scope="col" style={{ textAlign: "right" }}>Confirmed paid</th>
                <th scope="col" style={{ textAlign: "right" }}>Pending payment</th>
                <th scope="col" style={{ textAlign: "right" }}>Commission rate</th>
                <th scope="col" style={{ textAlign: "right" }}>Doctor share</th>
                <th scope="col" style={{ textAlign: "right" }}>Pending share</th>
              </tr>
            </thead>
            <tbody>
              {data.doctorShares.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "var(--clinic-muted)", padding: "1.5rem" }}>
                    No attributed invoices for {data.periodLabel.toLowerCase()}.
                  </td>
                </tr>
              ) : (
                data.doctorShares.map((doctor) => (
                  <tr key={doctor.doctorId}>
                    <td style={{ fontWeight: 600 }}>{doctor.doctorName}</td>
                    <td className="numeric" style={{ textAlign: "right" }}>EGP {formatCurrency(doctor.confirmedPaid)}</td>
                    <td className="numeric" style={{ textAlign: "right", color: "var(--clinic-warning)" }}>
                      EGP {formatCurrency(doctor.pendingPayment)}
                    </td>
                    <td className="numeric" style={{ textAlign: "right" }}>{doctor.commissionRate}%</td>
                    <td className="numeric" style={{ textAlign: "right", fontWeight: 700, color: "var(--clinic-success)" }}>
                      EGP {formatCurrency(doctor.doctorShare)}
                    </td>
                    <td className="numeric" style={{ textAlign: "right", color: "var(--clinic-muted)" }}>
                      EGP {formatCurrency(doctor.pendingShare)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
