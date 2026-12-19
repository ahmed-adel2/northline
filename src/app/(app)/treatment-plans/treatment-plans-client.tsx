"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, downloadCsv, formatCurrency, todayISO } from "@/lib/format";
import { ArrowUpRight } from "@/components/icons";
import {
  addTreatmentPlanStage,
  createTreatmentPlan,
  deleteTreatmentPlan,
  deleteTreatmentPlanStage,
  togglePlanItemStatus,
  recordPlanPayment,
  updateTreatmentPlanStage,
  PlanItem,
} from "./actions";
import { TreatmentPlan } from "@/db";

export interface PatientOption {
  id: string;
  name: string;
  patientNo: number;
  phone: string;
}

export interface DoctorOption {
  id: string;
  name: string;
}

const PLAN_PAGE_SIZE = 10;

type PlanDateRange = "last-week" | "last-month" | "all-time";

export function TreatmentPlansClient({
  initialPlans,
  patients,
  doctors,
  canWrite = true,
}: {
  initialPlans: TreatmentPlan[];
  patients: PatientOption[];
  doctors: DoctorOption[];
  canWrite?: boolean;
}) {
  const [plans, setPlans] = useState<TreatmentPlan[]>(initialPlans);
  const [isNewPlanModalOpen, setIsNewPlanModalOpen] = useState(false);
  const [stagePlan, setStagePlan] = useState<TreatmentPlan | null>(null);
  const [editingStageIndex, setEditingStageIndex] = useState<number | null>(null);
  const [paymentPlan, setPaymentPlan] = useState<TreatmentPlan | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("1000");
  const [submitting, setSubmitting] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);
  const [dateRange, setDateRange] = useState<PlanDateRange>("all-time");
  const [planPage, setPlanPage] = useState(1);
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});
  const [openActionsPlanId, setOpenActionsPlanId] = useState<string | null>(null);
  const [openStageActionsKey, setOpenStageActionsKey] = useState<string | null>(null);

  useEffect(() => {
    if (!openActionsPlanId && !openStageActionsKey) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest(".treatment-plan-menu, .treatment-stage-menu")
      ) {
        setOpenActionsPlanId(null);
        setOpenStageActionsKey(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      document.querySelector<HTMLElement>(
        ".treatment-plan-menu[open] > summary, .treatment-stage-menu[open] > summary",
      )?.focus();
      setOpenActionsPlanId(null);
      setOpenStageActionsKey(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openActionsPlanId, openStageActionsKey]);

  const toggleExpandPlan = (planId: string) => {
    setExpandedPlanIds((prev) => ({ ...prev, [planId]: !prev[planId] }));
  };

  // New plan state
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || "");
  const [newDoctorId, setNewDoctorId] = useState(doctors[0]?.id || "");
  const [newProcedure, setNewProcedure] = useState("Crown (Zirconia)");
  const [newTooth, setNewTooth] = useState("16");
  const [newUnitPrice, setNewUnitPrice] = useState("3500");
  const [newNotes, setNewNotes] = useState("");

  const openNewPlan = () => {
    setStagePlan(null);
    setEditingStageIndex(null);
    setNewProcedure("Crown (Zirconia)");
    setNewTooth("16");
    setNewUnitPrice("3500");
    setNewNotes("");
    setIsNewPlanModalOpen(true);
  };

  const openAddStage = (plan: TreatmentPlan) => {
    setStagePlan(plan);
    setEditingStageIndex(null);
    setNewProcedure("");
    setNewTooth("");
    setNewUnitPrice("");
    setNewNotes("");
    setIsNewPlanModalOpen(true);
  };

  const openEditStage = (plan: TreatmentPlan, itemIdx: number, item: PlanItem) => {
    setStagePlan(plan);
    setEditingStageIndex(itemIdx);
    setNewProcedure(item.procedure);
    setNewTooth(item.tooth ?? "");
    setNewUnitPrice(String(item.unitPrice));
    setNewNotes(item.notes ?? "");
    setIsNewPlanModalOpen(true);
  };

  const closePlanModal = () => {
    setIsNewPlanModalOpen(false);
    setStagePlan(null);
    setEditingStageIndex(null);
  };

  const matchingPatients = useMemo(() => {
    const query = patientSearch.trim().toLowerCase();
    if (!query || selectedPatient) return [];

    return patients.filter((patient) => {
      const patientCode = `P-${String(patient.patientNo).padStart(3, "0")}`;
      return (
        patient.name.toLowerCase().includes(query) ||
        patient.phone.toLowerCase().includes(query) ||
        patientCode.toLowerCase().includes(query) ||
        String(patient.patientNo).includes(query)
      );
    });
  }, [patientSearch, patients, selectedPatient]);

  const visiblePlans = useMemo(() => {
    const today = todayISO();
    const cutoff = dateRange === "last-week"
      ? addDays(today, -6)
      : dateRange === "last-month"
        ? addDays(today, -29)
        : null;

    const patientPlans = selectedPatient
      ? plans.filter(
      (plan) =>
        plan.patientId === selectedPatient.id ||
          (!plan.patientId && plan.patientName.toLowerCase() === selectedPatient.name.toLowerCase())
      )
      : plans;

    return patientPlans.filter((plan) =>
      cutoff === null ||
      (plan.createdDate >= cutoff && plan.createdDate <= today),
    );
  }, [plans, selectedPatient, dateRange]);
  const totalPlanPages = Math.max(1, Math.ceil(visiblePlans.length / PLAN_PAGE_SIZE));
  const currentPlanPage = Math.min(planPage, totalPlanPages);
  const paginatedPlans = visiblePlans.slice(
    (currentPlanPage - 1) * PLAN_PAGE_SIZE,
    currentPlanPage * PLAN_PAGE_SIZE,
  );
  const firstVisiblePlan = visiblePlans.length === 0
    ? 0
    : (currentPlanPage - 1) * PLAN_PAGE_SIZE + 1;
  const lastVisiblePlan = Math.min(currentPlanPage * PLAN_PAGE_SIZE, visiblePlans.length);

  const exportTreatmentPlans = () => {
    const today = todayISO();
    const rows = visiblePlans.map((plan) => {
      const items = (plan.items as PlanItem[]) || [];
      const procedures = items.map((item) =>
        `${item.procedure}${item.tooth ? ` (tooth ${item.tooth})` : ""} × ${item.quantity}`,
      ).join("; ");
      return [
        plan.planNo,
        plan.patientName,
        plan.doctorName ?? "",
        plan.createdDate,
        plan.status,
        procedures,
        plan.totalAmount,
        plan.paidAmount,
        String(Number(plan.totalAmount) - Number(plan.paidAmount)),
      ];
    });

    downloadCsv(
      `Northline-Treatment-Plans-${dateRange}-${today}.csv`,
      ["Plan #", "Patient", "Doctor", "Created date", "Status", "Procedures", "Total (EGP)", "Paid (EGP)", "Balance (EGP)"],
      rows,
    );
  };

  // Toggle procedure item status in DB
  const handleToggleItemStatus = async (planId: string, itemIdx: number) => {
    try {
      const res = await togglePlanItemStatus(planId, itemIdx);
      if (res.ok && res.data) {
        setPlans((prev) =>
          prev.map((p) => (p.id === planId ? (res.data as TreatmentPlan) : p))
        );
      }
    } catch (err) {
      alert("Failed to update status: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Record payment in DB
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentPlan) return;
    const amt = parseFloat(paymentAmount) || 0;
    if (amt <= 0) return;

    setSubmitting(true);
    try {
      const res = await recordPlanPayment(paymentPlan.id, amt);
      if (res.ok && res.data) {
        setPlans((prev) =>
          prev.map((p) => (p.id === paymentPlan.id ? (res.data as TreatmentPlan) : p))
        );
        setPaymentPlan(null);
        setPaymentAmount("1000");
      }
    } catch (err) {
      alert("Failed to record payment: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePlan = async (plan: TreatmentPlan) => {
    if (!window.confirm(`Permanently delete treatment plan ${plan.planNo} for ${plan.patientName}? This cannot be undone.`)) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await deleteTreatmentPlan(plan.id);
      if (!result.ok) {
        alert(result.error ?? "Failed to delete the treatment plan.");
        return;
      }
      setPlans((prev) => prev.filter((item) => item.id !== plan.id));
      setOpenActionsPlanId(null);
      setExpandedPlanIds((prev) => {
        const next = { ...prev };
        delete next[plan.id];
        return next;
      });
    } catch (error) {
      alert("Failed to delete the treatment plan: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStage = async (plan: TreatmentPlan, itemIdx: number, item: PlanItem) => {
    if (!window.confirm(`Delete the "${item.procedure}" stage from plan ${plan.planNo}? This cannot be undone.`)) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await deleteTreatmentPlanStage(plan.id, itemIdx);
      const updatedPlan = result.data;
      if (!result.ok || !updatedPlan) {
        alert(result.error ?? "Failed to delete the treatment stage.");
        return;
      }
      setPlans((prev) => prev.map((current) => current.id === plan.id ? updatedPlan : current));
    } catch (error) {
      alert("Failed to delete the treatment stage: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setSubmitting(false);
    }
  };

  // Create new plan in DB
  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const fd = new FormData();
    fd.append("patientId", newPatientId);
    fd.append("doctorId", newDoctorId);
    fd.append("procedure", newProcedure);
    fd.append("tooth", newTooth);
    fd.append("unitPrice", newUnitPrice);
    fd.append("notes", newNotes);

    try {
      const res = stagePlan
        ? editingStageIndex !== null
          ? await updateTreatmentPlanStage(stagePlan.id, editingStageIndex, fd)
          : await addTreatmentPlanStage(stagePlan.id, fd)
        : await createTreatmentPlan(fd);
      if (res.ok && res.data) {
        const updatedPlan = res.data as TreatmentPlan;
        if (stagePlan) {
          setPlans((prev) => prev.map((plan) => plan.id === updatedPlan.id ? updatedPlan : plan));
          setExpandedPlanIds((prev) => ({ ...prev, [updatedPlan.id]: true }));
        } else {
          setPlans((prev) => [updatedPlan, ...prev]);
        }
        closePlanModal();
        setNewNotes("");
      } else {
        alert(res.error ?? "Failed to save the treatment plan.");
      }
    } catch (err) {
      alert("Failed to create plan: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="treatment-wrap">
      <div className="page-header">
        <div>
          <div className="page-header-tag">
            <span>Comprehensive Care Plans</span>
          </div>
          <h1>Treatment Plans</h1>
          <p className="page-header-sub">Multi-phase dental restorations, staged appointments, and patient financial consent</p>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={openNewPlan} disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined}>
            <span>New plan</span> <ArrowUpRight />
          </button>
        </div>
      </div>

      <section className="card treatment-patient-search" aria-labelledby="treatment-patient-search-title">
        <div className="treatment-patient-search-heading">
          <div>
            <h2 id="treatment-patient-search-title">Find a patient’s treatment plans</h2>
            <p>Search active patient records by name, patient number, or phone.</p>
          </div>
          {selectedPatient && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setSelectedPatient(null);
                setPatientSearch("");
                setPlanPage(1);
              }}
            >
              View all plans
            </button>
          )}
        </div>

        <div className="treatment-patient-search-field">
          <label htmlFor="treatment-patient-search-input">Search patient records</label>
          <input
            id="treatment-patient-search-input"
            type="search"
            className="filter-search"
            value={patientSearch}
            onChange={(event) => {
              setPatientSearch(event.target.value);
              setSelectedPatient(null);
              setPlanPage(1);
            }}
            placeholder="Name, patient number, or phone"
            autoComplete="off"
            aria-describedby="treatment-patient-search-help"
          />
          <p id="treatment-patient-search-help">Choose a patient to see their saved treatment plans.</p>
        </div>

        {selectedPatient ? (
          <div className="treatment-patient-selection" aria-live="polite">
            <div>
              <strong>{selectedPatient.name}</strong>
              <span>
                P-{String(selectedPatient.patientNo).padStart(3, "0")} · {selectedPatient.phone}
              </span>
            </div>
            <span className="treatment-patient-plan-count">
              {visiblePlans.length} {visiblePlans.length === 1 ? "plan" : "plans"}
            </span>
          </div>
        ) : patientSearch.trim() ? (
          <>
            <p className="treatment-patient-search-status" aria-live="polite">
              {matchingPatients.length === 0
                ? "No active patients match that search. Try another name, number, or phone."
                : `${matchingPatients.length > 8 ? "Showing the first 8 of " : ""}${matchingPatients.length} ${matchingPatients.length === 1 ? "patient" : "patients"}. Select one to view their plans.`}
            </p>
            {matchingPatients.length > 0 && (
              <ul className="treatment-patient-results" aria-label="Matching patients">
                {matchingPatients.slice(0, 8).map((patient) => (
                  <li key={patient.id}>
                    <button
                      type="button"
                      className="treatment-patient-result"
                      onClick={() => {
                        setSelectedPatient(patient);
                        setPatientSearch(patient.name);
                        setNewPatientId(patient.id);
                        setPlanPage(1);
                      }}
                    >
                      <span className="patient-avatar-mini" aria-hidden="true">
                        {patient.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="treatment-patient-result-copy">
                        <strong>{patient.name}</strong>
                        <span>
                          P-{String(patient.patientNo).padStart(3, "0")} · {patient.phone}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </section>
      <div className="history-export-toolbar treatment-plan-export-toolbar">
        <p className="history-export-count">
          Showing {firstVisiblePlan}–{lastVisiblePlan} of {visiblePlans.length} treatment plans (maximum {PLAN_PAGE_SIZE} per page).
        </p>
        <div className="history-export-controls">
          <label className="history-export-label" htmlFor="treatment-plan-date-range">
            <span>Plan dates</span>
            <select
              id="treatment-plan-date-range"
              className="history-export-select"
              value={dateRange}
              onChange={(event) => {
                setDateRange(event.target.value as PlanDateRange);
                setPlanPage(1);
              }}
            >
              <option value="last-week">Last week (7 days)</option>
              <option value="last-month">Last month (30 days)</option>
              <option value="all-time">All time</option>
            </select>
          </label>
          <button type="button" className="button button-secondary" onClick={exportTreatmentPlans}>
            Download for Excel
          </button>
        </div>
      </div>
      <div>
        {visiblePlans.length === 0 ? (
          <div className="treatment-plan-empty" aria-live="polite">
            <p>
              {dateRange !== "all-time"
                ? "No treatment plans match this date range."
                : selectedPatient
                  ? `No treatment plans are saved for ${selectedPatient.name} yet.`
                  : "No treatment plans are saved yet."}
            </p>
            <button
              type="button"
              className="button button-primary"
              disabled={!canWrite}
              title={!canWrite ? "Read-only access" : undefined}
              onClick={() => {
                if (selectedPatient) setNewPatientId(selectedPatient.id);
                openNewPlan();
              }}
            >
              {selectedPatient ? `Create a plan for ${selectedPatient.name}` : "Create the first plan"}
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {paginatedPlans.map((plan) => {
              const totalNum = parseFloat(plan.totalAmount) || 0;
              const paidNum = parseFloat(plan.paidAmount) || 0;
              const pct = totalNum > 0 ? Math.round((paidNum / totalNum) * 100) : 0;
              const items = (plan.items as PlanItem[]) || [];
              const isExpanded = !!expandedPlanIds[plan.id];
              const hasOpenActions =
                openActionsPlanId === plan.id ||
                openStageActionsKey?.startsWith(`${plan.id}:`) === true;

              return (
                <div
                  key={plan.id}
                  className={`card treatment-plan-card ${isExpanded ? "treatment-plan-card-active" : ""} ${hasOpenActions ? "has-open-actions" : ""}`}
                >
                  <div
                    className="treatment-plan-summary"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "1.5rem",
                    }}
                  >
                    <div className="treatment-plan-meta" style={{ flex: "1 1 260px", minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                        <span className="patient-id">{plan.planNo}</span>
                        <span className={`badge badge-plan-${plan.status}`}>{plan.status}</span>
                      </div>
                      <div style={{ fontSize: "1.1rem", fontWeight: 700, marginTop: "0.45rem", color: "var(--clinic-ink)" }}>
                        {plan.patientName}
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "var(--clinic-muted)", marginTop: "0.2rem" }}>
                        {plan.doctorName} · {items.length} {items.length === 1 ? "procedure" : "procedures"}
                        {items[0]?.procedure ? ` (${items[0].procedure}${items.length > 1 ? ` +${items.length - 1} more` : ""})` : ""}
                      </div>
                    </div>

                    <div className="treatment-plan-payment" style={{ flex: "1 1 220px", maxWidth: "360px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.4rem", gap: "0.75rem" }}>
                        <span style={{ fontFamily: "var(--font-geist-mono)", fontWeight: 700, color: "var(--clinic-ink)" }}>
                          {pct}% paid
                        </span>
                        <span style={{ color: "var(--clinic-muted)", fontFamily: "var(--font-geist-mono)" }}>
                          EGP {formatCurrency(paidNum)} / {formatCurrency(totalNum)}
                        </span>
                      </div>
                      <div className="progress-bar-track" style={{ height: "8px" }}>
                        <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="treatment-plan-actions">
                      <details
                        className="treatment-plan-menu"
                        open={openActionsPlanId === plan.id}
                        onToggle={(event) => {
                          if ((event.currentTarget as HTMLDetailsElement).open) {
                            setOpenActionsPlanId(plan.id);
                            setOpenStageActionsKey(null);
                          } else if (openActionsPlanId === plan.id) {
                            setOpenActionsPlanId(null);
                          }
                        }}
                      >
                        <summary aria-label={`More actions for plan ${plan.planNo}`} title="More actions">
                          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <circle cx="5" cy="12" r="1.8" />
                            <circle cx="12" cy="12" r="1.8" />
                            <circle cx="19" cy="12" r="1.8" />
                          </svg>
                        </summary>
                        <div className="treatment-plan-menu-items">
                          <button
                            type="button"
                            onClick={() => {
                              toggleExpandPlan(plan.id);
                              setOpenActionsPlanId(null);
                            }}
                          >
                            {isExpanded ? "Hide procedures" : `View procedures (${items.length})`}
                          </button>
                          {paidNum < totalNum && <button
                              type="button"
                              disabled={!canWrite}
                              title={!canWrite ? "Read-only access" : undefined}
                              onClick={() => {
                                setPaymentPlan(plan);
                                setPaymentAmount(String(totalNum - paidNum));
                                setOpenActionsPlanId(null);
                              }}
                            >
                              Record payment
                            </button>}
                          <button
                            type="button"
                            disabled={!canWrite}
                            title={!canWrite ? "Read-only access" : undefined}
                            onClick={() => {
                              openAddStage(plan);
                              setOpenActionsPlanId(null);
                            }}
                          >
                            Add stage
                          </button>
                          <button
                            type="button"
                            className="treatment-plan-menu-delete"
                            disabled={!canWrite || submitting}
                            title={!canWrite ? "Read-only access" : undefined}
                            onClick={() => void handleDeletePlan(plan)}
                          >
                            Delete plan
                          </button>
                        </div>
                      </details>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="treatment-details-panel">
                      <div className="treatment-details-label">Staged Procedures</div>
                      <div className="treatment-stage-list">
                        {items.map((item, idx) => (
                          <div
                            key={idx}
                            className="treatment-stage"
                          >
                            <div className="treatment-stage-details">
                              {item.tooth ? <span className="tooth-badge">{item.tooth}</span> : <span className="treatment-stage-no-tooth">—</span>}
                              <span className="treatment-stage-copy">
                                <span className="treatment-stage-name">{item.procedure}</span>
                                {item.notes && <span className="treatment-stage-notes">{item.notes}</span>}
                              </span>
                            </div>
                            <div className="treatment-stage-controls">
                              <span className="treatment-stage-amount">
                                {item.quantity} × EGP {formatCurrency(item.unitPrice)}
                              </span>
                              <button
                                type="button"
                                className={`badge badge-${item.status} treatment-stage-status`}
                                style={{ cursor: canWrite ? "pointer" : "not-allowed", border: "1px solid" }}
                                disabled={!canWrite}
                                title={!canWrite ? "Read-only access" : "Click to advance status"}
                                onClick={() => handleToggleItemStatus(plan.id, idx)}
                              >
                                {item.status} ↺
                              </button>
                              <div className="treatment-stage-actions treatment-stage-actions-desktop">
                                <button
                                  type="button"
                                  className="treatment-stage-action"
                                  disabled={!canWrite || submitting}
                                  title={!canWrite ? "Read-only access" : undefined}
                                  onClick={() => openEditStage(plan, idx, item)}
                                  aria-label={`Edit ${item.procedure} stage`}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="treatment-stage-action treatment-stage-action-delete"
                                  disabled={!canWrite || submitting}
                                  title={!canWrite ? "Read-only access" : undefined}
                                  onClick={() => void handleDeleteStage(plan, idx, item)}
                                  aria-label={`Delete ${item.procedure} stage`}
                                >
                                  Delete
                                </button>
                              </div>
                              <details
                                className="treatment-stage-menu"
                                open={openStageActionsKey === `${plan.id}:${idx}`}
                                onToggle={(event) => {
                                  const stageKey = `${plan.id}:${idx}`;
                                  if ((event.currentTarget as HTMLDetailsElement).open) {
                                    setOpenActionsPlanId(null);
                                    setOpenStageActionsKey(stageKey);
                                  } else if (openStageActionsKey === stageKey) {
                                    setOpenStageActionsKey(null);
                                  }
                                }}
                              >
                                <summary
                                  aria-label={`More actions for ${item.procedure} stage`}
                                  title="More actions"
                                >
                                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <circle cx="5" cy="12" r="1.8" />
                                    <circle cx="12" cy="12" r="1.8" />
                                    <circle cx="19" cy="12" r="1.8" />
                                  </svg>
                                </summary>
                                <div className="treatment-stage-menu-items">
                                  <button
                                    type="button"
                                    disabled={!canWrite || submitting}
                                    title={!canWrite ? "Read-only access" : undefined}
                                    onClick={() => {
                                      setOpenStageActionsKey(null);
                                      openEditStage(plan, idx, item);
                                    }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="treatment-stage-menu-delete"
                                    disabled={!canWrite || submitting}
                                    title={!canWrite ? "Read-only access" : undefined}
                                    onClick={() => {
                                      setOpenStageActionsKey(null);
                                      void handleDeleteStage(plan, idx, item);
                                    }}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </details>
                            </div>
                          </div>
                        ))}
                      </div>
                      {plan.notes && (
                        <div className="treatment-details-notes">
                          <strong>Clinical Notes:</strong> {plan.notes}
                        </div>
                      )}
                      {visiblePlans.length > PLAN_PAGE_SIZE && (
                        <nav className="treatment-plan-pagination" aria-label="Treatment plan pages">
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={currentPlanPage === 1}
                            onClick={() => setPlanPage((page) => Math.max(1, page - 1))}
                          >
                            Previous
                          </button>
                          <span aria-live="polite">Page {currentPlanPage} of {totalPlanPages}</span>
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={currentPlanPage === totalPlanPages}
                            onClick={() => setPlanPage((page) => Math.min(totalPlanPages, page + 1))}
                          >
                            Next
                          </button>
                        </nav>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* New Plan Modal */}
      {isNewPlanModalOpen && (
        <div className="modal-backdrop" onClick={closePlanModal}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">{stagePlan ? editingStageIndex !== null ? "Edit Treatment Stage" : "Additional Treatment Stage" : "Comprehensive Clinical Plan"}</span>
                <h2>{stagePlan ? editingStageIndex !== null ? `Edit stage in ${stagePlan.planNo}` : `Add stage to ${stagePlan.planNo}` : "New Treatment Plan"}</h2>
                <p>{stagePlan ? editingStageIndex !== null ? `Update this procedure in ${stagePlan.patientName}’s plan.` : `Add a procedure under ${stagePlan.patientName}’s existing plan.` : "Formulate staged procedures, teeth mapping, and financial agreement"}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closePlanModal}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreatePlan} style={{ display: "contents" }}>
              <div className="modal-body">
                {!stagePlan && <div className="modal-grid-2">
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
                      Attending Dentist
                      <span className="modal-field-hint">Clinical Lead</span>
                    </label>
                    <select
                      value={newDoctorId}
                      onChange={(e) => setNewDoctorId(e.target.value)}
                      className="modal-select"
                      required
                    >
                      {!doctors.length && <option value="" disabled>No active dentists available</option>}
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>}

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      {stagePlan ? "Stage procedure" : "Primary Procedure"}
                      <span className="modal-field-hint">e.g. Root Canal, Crown</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newProcedure}
                      onChange={(e) => setNewProcedure(e.target.value)}
                      className="modal-input"
                      placeholder="e.g. Ceramic Crown / Endodontic Treatment"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Tooth # (FDI Notation)
                      <span className="modal-field-hint">Optional</span>
                    </label>
                    <input
                      type="text"
                      value={newTooth}
                      onChange={(e) => setNewTooth(e.target.value)}
                      placeholder="e.g. 16, 26, Upper Arch"
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-field">
                  <label>
                    {stagePlan ? "Stage fee (EGP)" : "Estimated Procedure Fee (EGP)"}
                    <span className="modal-field-hint">{stagePlan ? "Added to the existing plan total" : "Total gross before discounts"}</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={newUnitPrice}
                    onChange={(e) => setNewUnitPrice(e.target.value)}
                    className="modal-input"
                    placeholder={stagePlan ? "e.g. 1200" : "e.g. 4500"}
                  />
                </div>

                <div className="modal-field">
                  <label>
                    {stagePlan ? "Stage notes" : "Clinical & Financial Notes"}
                    <span className="modal-field-hint">{stagePlan ? "Optional details for this stage" : "Milestones, consent, scheduling"}</span>
                  </label>
                  <textarea
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="modal-textarea"
                    rows={3}
                    placeholder="Phase sequencing, scheduled milestones, financial consent..."
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={closePlanModal}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : editingStageIndex !== null ? "Save Stage" : stagePlan ? "Add Stage" : "Create Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentPlan && (
        <div className="modal-backdrop" onClick={() => setPaymentPlan(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Billing Settlement</span>
                <h2>Record Plan Payment</h2>
                <p>Apply installment towards plan {paymentPlan.planNo}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPaymentPlan(null)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleRecordPayment} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-info-banner">
                  <span>Patient: <strong>{paymentPlan.patientName}</strong> · Remaining: <strong>EGP {formatCurrency(parseFloat(paymentPlan.totalAmount) - parseFloat(paymentPlan.paidAmount))}</strong></span>
                </div>

                <div className="modal-field">
                  <label>
                    Payment Amount (EGP)
                    <span className="modal-field-hint">Current collection</span>
                  </label>
                  <input
                    type="number"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="modal-input"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setPaymentPlan(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Confirming..." : "Apply Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
