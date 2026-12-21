"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { addDays, downloadCsv, formatCurrency, fmtDate as formatDate, todayISO } from "@/lib/format";
import { ArrowUpRight } from "@/components/icons";
import { createInsuranceClaim, approveInsuranceClaim, deleteInsuranceClaim, recordInsuranceReimbursement, updateInsuranceClaim } from "./actions";
import type { InsuranceClaim, InsuranceReimbursement } from "@/db";

const CLAIM_FILTERS = ["All", "submitted", "approved", "partial", "paid", "rejected", "draft"];
const CLAIM_HISTORY_LIMIT = 10;

type ClaimHistoryRange = "last-week" | "last-month" | "all-history";

type ReimbursementRow = Pick<InsuranceReimbursement, "id" | "claimId" | "paidDate" | "amount" | "reference"> & {
  claimNo: string;
};

function InsuranceClaimActions({
  claim,
  canWrite,
  canApprove,
  canDelete,
  onEdit,
  onApprove,
  onDelete,
}: {
  claim: InsuranceClaim;
  canWrite: boolean;
  canApprove: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onApprove: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = `claim-actions-${claim.id}`;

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
    const menuHeight = canApprove ? 140 : 96;
    const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = bounds.bottom + menuHeight + 8 <= window.innerHeight
      ? bounds.bottom + 6
      : Math.max(8, bounds.top - menuHeight - 6);
    setMenuPosition({ top, left });
    setOpen(true);
  };

  return (
    <div className="insurance-actions-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="insurance-actions-trigger"
        aria-label={`More actions for claim ${claim.claimNo}`}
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
          className="insurance-actions-popover"
          role="group"
          aria-label={`Actions for claim ${claim.claimNo}`}
          style={{ position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", bottom: "auto" }}
        >
          <button type="button" className="button button-secondary" disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined} onClick={() => { setOpen(false); onEdit(); }}>
            Edit
          </button>
          {canApprove && (
            <button type="button" className="button button-primary" disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined} onClick={() => { setOpen(false); onApprove(); }}>
              Approve
            </button>
          )}
          <button
            type="button"
            className="button button-secondary actions-menu-delete"
            disabled={!canWrite || !canDelete}
            title={!canWrite ? "Read-only access" : canDelete ? undefined : "Claims with recorded reimbursements cannot be deleted"}
            onClick={() => { setOpen(false); onDelete(); }}
          >
            Delete
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function InsuranceClient({
  initialClaims,
  patients,
  doctors = [],
  invoiceDoctors = {},
  initialReimbursements,
  canViewReimbursements,
  canManageReimbursements,
  canWrite,
}: {
  initialClaims: InsuranceClaim[];
  patients: Array<{ id: string; name: string }>;
  doctors?: Array<{ id: string; name: string; commissionRate: number; active: boolean }>;
  invoiceDoctors?: Record<string, { doctorName: string; commissionRate: number }>;
  initialReimbursements: ReimbursementRow[];
  canViewReimbursements: boolean;
  canManageReimbursements: boolean;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [claims, setClaims] = useState<InsuranceClaim[]>(initialClaims);
  const [reimbursements, setReimbursements] = useState(initialReimbursements);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [historyExportRange, setHistoryExportRange] = useState<ClaimHistoryRange>("all-history");
  const [showInsuranceOverflowHint, setShowInsuranceOverflowHint] = useState(false);
  const insuranceTableWrapRef = useRef<HTMLDivElement>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newClaimError, setNewClaimError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reimbursementError, setReimbursementError] = useState("");
  const [reimbursementSaving, setReimbursementSaving] = useState(false);
  const [reimbursementSuccess, setReimbursementSuccess] = useState("");
  const [editingClaim, setEditingClaim] = useState<InsuranceClaim | null>(null);
  const [referenceHistoryClaim, setReferenceHistoryClaim] = useState<InsuranceClaim | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState("");
  const [editValues, setEditValues] = useState({
    patientId: "", doctorId: "", claimNo: "", insurance: "", memberId: "", submittedDate: "",
    amount: "", approvedAmount: "", status: "submitted", rejectionReason: "", notes: "", invoiceId: "",
  });

  // New claim form state
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || "");
  const [newDoctorId, setNewDoctorId] = useState("");
  const [newInsurer, setNewInsurer] = useState("Misr Insurance");
  const [newMemberId, setNewMemberId] = useState("MI-99881122");
  const [newAmount, setNewAmount] = useState("450");
  const [newNotes, setNewNotes] = useState("");

  const filteredClaims = useMemo(() => {
    return claims.filter((c) => {
      const matchSearch =
        c.patientName.toLowerCase().includes(search.toLowerCase()) ||
        c.insurance.toLowerCase().includes(search.toLowerCase()) ||
        c.claimNo.toLowerCase().includes(search.toLowerCase()) ||
        (c.memberId && c.memberId.toLowerCase().includes(search.toLowerCase()));
      const matchStatus =
        statusFilter === "All" ||
        c.status.toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [claims, search, statusFilter]);
  const visibleClaims = filteredClaims.slice(0, CLAIM_HISTORY_LIMIT);

  const { reimbursementsByClaim, reimbursedByClaim } = useMemo(() => {
    const byClaim = new Map<string, ReimbursementRow[]>();
    const totals = new Map<string, number>();
    for (const reimbursement of reimbursements) {
      const history = byClaim.get(reimbursement.claimId) ?? [];
      history.push(reimbursement);
      byClaim.set(reimbursement.claimId, history);
      totals.set(reimbursement.claimId, (totals.get(reimbursement.claimId) ?? 0) + Number(reimbursement.amount));
    }
    return { reimbursementsByClaim: byClaim, reimbursedByClaim: totals };
  }, [reimbursements]);

  const doctorsById = useMemo(
    () => new Map(doctors.map((doctor) => [doctor.id, doctor])),
    [doctors],
  );

  const getClaimFinancials = (claim: InsuranceClaim) => {
    const directDoctor = claim.doctorId ? doctorsById.get(claim.doctorId) : undefined;
    const key = claim.invoiceId?.trim().toLowerCase() ?? "";
    const invoiceDoctor = key ? invoiceDoctors[key] : undefined;
    const doctorName = directDoctor?.name ?? invoiceDoctor?.doctorName ?? null;
    const rate = directDoctor?.commissionRate ?? invoiceDoctor?.commissionRate ?? 0;
    const hasDoctor = Boolean(doctorName);
    const received = reimbursedByClaim.get(claim.id) ?? 0;
    const claimed = Number(claim.amount) || 0;
    const approved = claim.approvedAmount !== null ? Number(claim.approvedAmount) || 0 : null;
    const pending =
      claim.status === "rejected" || claim.status === "draft"
        ? 0
        : claim.status === "approved" || claim.status === "partial" || claim.status === "paid"
          ? Math.max(0, (approved ?? claimed) - received)
          : claimed;
    const doctorShare = hasDoctor ? Number(((received * rate) / 100).toFixed(2)) : null;
    const pendingShare = hasDoctor ? Number(((pending * rate) / 100).toFixed(2)) : null;
    return { doctorName, commissionRate: rate, received, pending, doctorShare, pendingShare };
  };

  const handleExportClaimHistory = () => {
    const today = todayISO();
    const cutoff = historyExportRange === "last-week"
      ? addDays(today, -6)
      : historyExportRange === "last-month"
        ? addDays(today, -29)
        : null;
    const exportClaims = claims.filter((claim) =>
      cutoff === null ||
      (claim.submittedDate !== null && claim.submittedDate >= cutoff && claim.submittedDate <= today),
    );
    const rows = exportClaims.flatMap((claim) => {
      const fin = getClaimFinancials(claim);
      const claimDetails = [
        claim.claimNo,
        claim.patientName,
        fin.doctorName ?? "",
        claim.insurance,
        claim.memberId ?? "",
        claim.submittedDate ?? "",
        claim.amount,
        claim.approvedAmount ?? "",
        fin.pending.toFixed(2),
        fin.doctorShare !== null ? fin.doctorShare.toFixed(2) : "",
        claim.status,
        claim.rejectionReason ?? "",
        claim.notes ?? "",
      ];
      const referenceHistory = canViewReimbursements
        ? reimbursementsByClaim.get(claim.id) ?? []
        : [];
      return referenceHistory.length > 0
        ? referenceHistory.map((item) => [...claimDetails, item.paidDate, item.amount, item.reference ?? ""])
        : [[...claimDetails, "", "", ""]];
    });

    downloadCsv(
      `Northline-Insurance-History-${historyExportRange}-${today}.csv`,
      ["Claim ID", "Patient", "Doctor", "Insurance Provider", "Policy / Member ID", "Submitted", "Claimed (EGP)", "Approved (EGP)", "Pending (EGP)", "Doctor Share (EGP)", "Status", "Rejection Reason", "Notes", "Received Date", "Amount Received (EGP)", "Reference"],
      rows,
    );
  };

  useEffect(() => {
    const tableWrap = insuranceTableWrapRef.current;
    if (!tableWrap) return;

    const updateOverflowHint = () => {
      setShowInsuranceOverflowHint(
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
  }, [filteredClaims]);

  const approvedTotal = useMemo(
    () => claims.filter((c) => c.status === "approved" || c.status === "partial" || c.status === "paid").reduce((s, c) => s + (parseFloat(c.approvedAmount ?? "0") || 0), 0),
    [claims]
  );
  const pendingTotal = useMemo(
    () => claims.filter((c) => c.status === "submitted" || c.status === "pending").reduce((s, c) => s + (parseFloat(c.amount) || 0), 0),
    [claims]
  );
  const rejectedCount = useMemo(
    () => claims.filter((c) => c.status === "rejected" || c.status === "draft").length,
    [claims]
  );
  const eligibleClaims = useMemo(
    () => claims.filter((claim) =>
      (claim.status === "approved" || claim.status === "partial") &&
      Number(claim.approvedAmount ?? 0) > (reimbursedByClaim.get(claim.id) ?? 0),
    ),
    [claims, reimbursedByClaim],
  );
  const referenceHistory = referenceHistoryClaim
    ? reimbursementsByClaim.get(referenceHistoryClaim.id) ?? []
    : [];

  useEffect(() => {
    if (!referenceHistoryClaim) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReferenceHistoryClaim(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [referenceHistoryClaim]);

  const handleCreateClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNewClaimError("");
    const fd = new FormData();
    fd.append("patientId", newPatientId);
    if (newDoctorId) fd.append("doctorId", newDoctorId);
    fd.append("insurance", newInsurer);
    fd.append("memberId", newMemberId);
    fd.append("amount", newAmount);
    fd.append("notes", newNotes);

    try {
      const res = await createInsuranceClaim(fd);
      if (!res.ok || !res.data) {
        setNewClaimError(res.error || "The claim could not be submitted.");
        return;
      }
      setClaims([res.data, ...claims]);
      setIsModalOpen(false);
      setNewDoctorId("");
      setNewNotes("");
    } catch (err) {
      setNewClaimError(err instanceof Error ? err.message : "The claim could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveClaim = async (claimId: string) => {
    setActionError("");
    try {
      const res = await approveInsuranceClaim(claimId);
      if (!res.ok || !res.data) {
        setActionError(res.error || "The claim could not be marked approved.");
        return;
      }
      setClaims((prev) => prev.map((c) => (c.id === claimId ? res.data : c)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The claim could not be marked approved.");
    }
  };

  const handleDeleteClaim = async (claim: InsuranceClaim) => {
    if (!window.confirm(`Permanently delete claim ${claim.claimNo}? This cannot be undone.`)) {
      return;
    }

    setActionError("");
    try {
      const result = await deleteInsuranceClaim(claim.id);
      if (!result.ok) {
        setActionError(result.error || "The claim could not be deleted.");
        return;
      }
      setClaims((current) => current.filter((item) => item.id !== claim.id));
      setReimbursements((current) => current.filter((item) => item.claimId !== claim.id));
      router.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The claim could not be deleted.");
    }
  };

  const handleRecordReimbursement = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setReimbursementSaving(true);
    setReimbursementError("");
    setReimbursementSuccess("");
    try {
      const result = await recordInsuranceReimbursement(new FormData(form));
      if (!result.ok || !result.data) {
        setReimbursementError(result.error || "The reimbursement could not be recorded.");
        return;
      }
      const claim = claims.find((item) => item.id === result.data.claimId);
      setReimbursements((current) => [
        { ...result.data, claimNo: claim?.claimNo ?? "Claim" },
        ...current,
      ]);
      if (result.claimStatus) {
        setClaims((current) =>
          current.map((item) =>
            item.id === result.data.claimId ? { ...item, status: result.claimStatus } : item,
          ),
        );
      }
      form.reset();
      setReimbursementSuccess("Reimbursement recorded as received.");
      router.refresh();
    } catch (error) {
      setReimbursementError(error instanceof Error ? error.message : "The reimbursement could not be recorded.");
    } finally {
      setReimbursementSaving(false);
    }
  };

  const openEditClaim = (claim: InsuranceClaim) => {
    setEditingClaim(claim);
    setEditError("");
    setEditValues({
      patientId: claim.patientId ?? "",
      doctorId: claim.doctorId ?? "",
      claimNo: claim.claimNo,
      insurance: claim.insurance,
      memberId: claim.memberId ?? "",
      submittedDate: claim.submittedDate ?? "",
      amount: claim.amount,
      approvedAmount: claim.approvedAmount ?? "",
      status: claim.status,
      rejectionReason: claim.rejectionReason ?? "",
      notes: claim.notes ?? "",
      invoiceId: claim.invoiceId ?? "",
    });
  };

  const handleUpdateClaim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingClaim) return;
    setEditSubmitting(true);
    setEditError("");
    try {
      const result = await updateInsuranceClaim(editingClaim.id, new FormData(e.currentTarget));
      if (!result.ok || !result.data) {
        setEditError(result.error || "The claim could not be saved. Check the details and try again.");
        return;
      }
      setClaims((current) => current.map((claim) => claim.id === editingClaim.id ? result.data as InsuranceClaim : claim));
      setEditingClaim(null);
    } catch {
      setEditError("The claim could not be saved. Check your connection and try again.");
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div className="insurance-wrap">
      <div className="page-header">
        <div>
          <div className="page-header-tag">
            <span>Third-Party Payers</span>
          </div>
          <h1>Insurance &amp; Claims</h1>
          <p className="page-header-sub">{claims.length} claims on file · Claim status is recorded here; insurer submissions are not automated.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={() => setIsModalOpen(true)} disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined}>
            <span>New claim</span> <ArrowUpRight />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid kpi-grid-4" style={{ marginBottom: "1.5rem" }}>
        {[
          { label: "Total Claims", value: String(claims.length), sub: "Submitted files", isDanger: false },
          { label: "Approved claim amounts", value: `EGP ${formatCurrency(approvedTotal)}`, sub: "Approved amounts are not cash received", isDanger: false },
          { label: "Pending Adjudication", value: `EGP ${formatCurrency(pendingTotal)}`, sub: "Under insurer review", isDanger: false },
          { label: "Rejected / Drafts", value: String(rejectedCount), sub: "Needs revision", isDanger: rejectedCount > 0 },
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
      {actionError && <p role="alert" className="m-error">{actionError}</p>}

      {(canManageReimbursements || canViewReimbursements) && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2>Record insurer reimbursement</h2>
              <p className="page-header-sub">Record money actually received. The total cannot exceed the claim&apos;s approved amount.</p>
            </div>
          </div>
          <form onSubmit={handleRecordReimbursement} className="modal-body">
           <fieldset disabled={!canManageReimbursements} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
            <div className="modal-grid-2">
              <div className="modal-field">
                <label htmlFor="reimbursement-claim">Approved claim</label>
                <select id="reimbursement-claim" name="claimId" className="modal-select" required disabled={eligibleClaims.length === 0}>
                  <option value="">Select a claim</option>
                  {eligibleClaims.map((claim) => {
                    const remaining = Number(claim.approvedAmount ?? 0) - (reimbursedByClaim.get(claim.id) ?? 0);
                    return <option key={claim.id} value={claim.id}>{claim.claimNo} · {claim.patientName} · remaining EGP {formatCurrency(remaining)}</option>;
                  })}
                </select>
              </div>
              <div className="modal-field">
                <label htmlFor="reimbursement-date">Received date</label>
                <input id="reimbursement-date" name="paidDate" type="date" className="modal-input" defaultValue={new Date().toISOString().slice(0, 10)} required />
              </div>
              <div className="modal-field">
                <label htmlFor="reimbursement-amount">Amount received (EGP)</label>
                <input id="reimbursement-amount" name="amount" type="number" min="0.01" step="0.01" className="modal-input" required disabled={eligibleClaims.length === 0} />
              </div>
              <div className="modal-field">
                <label htmlFor="reimbursement-reference">Payment reference (optional)</label>
                <input id="reimbursement-reference" name="reference" maxLength={100} className="modal-input" />
              </div>
            </div>
            {eligibleClaims.length === 0 && <p role="status">No approved claims have an outstanding reimbursement balance.</p>}
            {reimbursementError && <p role="alert" className="m-error">{reimbursementError}</p>}
            {reimbursementSuccess && <p role="status" className="m-success">{reimbursementSuccess}</p>}
            <button type="submit" className="button button-primary" disabled={!canManageReimbursements || reimbursementSaving || eligibleClaims.length === 0} title={!canManageReimbursements ? "Read-only access" : undefined}>
              {reimbursementSaving ? "Recording…" : "Record received payment"}
            </button>
           </fieldset>
          </form>

        </section>
      )}

      {/* Filter Bar with Search and Chips */}
      <div className="filter-bar">
        <input
          type="text"
          placeholder="Search by claim #, patient, insurer, or member ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="filter-search"
        />
        <div className="filter-chips">
          {CLAIM_FILTERS.map((st) => (
            <button
              type="button"
              key={st}
              className={`filter-chip ${statusFilter === st ? "active" : ""}`}
              onClick={() => setStatusFilter(st)}
            >
              {st === "All" ? "All Claims" : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="history-export-toolbar">
        <p className="history-export-count">
          Showing {visibleClaims.length} of {filteredClaims.length} matching claims (maximum {CLAIM_HISTORY_LIMIT}).
        </p>
        <div className="history-export-controls">
          <label className="history-export-label" htmlFor="insurance-history-range">
            <span className="ml-1">Export history</span>
            <select
              id="insurance-history-range"
              className="history-export-select"
              value={historyExportRange}
              onChange={(event) => {
                const range = event.target.value;
                if (range === "last-week" || range === "last-month" || range === "all-history") {
                  setHistoryExportRange(range);
                }
              }}
            >
              <option value="last-week">Last week (7 days)</option>
              <option value="last-month">Last month (30 days)</option>
              <option value="all-history">All history</option>
            </select>
          </label>
          <button type="button" className="button button-secondary" onClick={handleExportClaimHistory}>
            Download for Excel
          </button>
        </div>
      </div>

      {/* Table */}
      <div
        ref={insuranceTableWrapRef}
        className={`table-wrap card insurance-table-wrap${showInsuranceOverflowHint ? " has-overflow-hint" : ""}`}
      >
        <table className="data-table insurance-data-table">
          <thead>
            <tr>
              <th>Claim ID</th>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Insurance Provider</th>
              <th>Policy / Member ID</th>
              <th>Submitted</th>
              <th>Claimed (EGP)</th>
              <th>Approved (EGP)</th>
              <th>Pending (EGP)</th>
              <th>Doctor Share</th>
              <th>Status</th>
              {canViewReimbursements && <th>References</th>}
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleClaims.map((c) => {
              const fin = getClaimFinancials(c);
              return (
              <tr key={c.id}>
                <td data-label="Claim ID" style={{ fontWeight: 650, fontFamily: "var(--font-geist-mono)" }}>{c.claimNo}</td>
                <td data-label="Patient" style={{ fontWeight: 600 }}>{c.patientName}</td>
                <td data-label="Doctor">{fin.doctorName ?? "—"}</td>
                <td data-label="Insurance Provider">
                  <span className="insurance-pill">{c.insurance}</span>
                </td>
                <td data-label="Policy / Member ID" style={{ fontFamily: "var(--font-geist-mono)" }}>{c.memberId || "—"}</td>
                <td data-label="Submitted">{formatDate(c.submittedDate || "")}</td>
                <td data-label="Claimed (EGP)" style={{ fontFamily: "var(--font-geist-mono)" }}>EGP {formatCurrency(parseFloat(c.amount) || 0)}</td>
                <td data-label="Approved (EGP)" style={{ fontFamily: "var(--font-geist-mono)", fontWeight: 600, color: "var(--clinic-teal)" }}>
                  {c.approvedAmount ? `EGP ${formatCurrency(parseFloat(c.approvedAmount) || 0)}` : "—"}
                </td>
                <td data-label="Pending (EGP)" style={{ fontFamily: "var(--font-geist-mono)", color: fin.pending > 0 ? "var(--clinic-warning)" : "var(--clinic-muted)" }}>
                  EGP {formatCurrency(fin.pending)}
                </td>
                <td data-label="Doctor Share" style={{ fontFamily: "var(--font-geist-mono)" }}>
                  {fin.doctorShare !== null ? (
                    <>
                      <strong style={{ color: "var(--clinic-success)" }}>EGP {formatCurrency(fin.doctorShare)}</strong>
                      {fin.pendingShare !== null && fin.pendingShare > 0 && (
                        <div style={{ fontSize: "0.72rem", color: "var(--clinic-muted)" }}>
                          Pending: EGP {formatCurrency(fin.pendingShare)}
                        </div>
                      )}
                    </>
                  ) : "—"}
                </td>
                <td data-label="Status">
                  <span className={`badge badge-claim-${c.status}`}>{c.status}</span>
                </td>
                {canViewReimbursements && (
                  <td data-label="References">
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => setReferenceHistoryClaim(c)}
                      aria-label={`View reimbursement reference history for claim ${c.claimNo}`}
                    >
                      History ({reimbursementsByClaim.get(c.id)?.length ?? 0})
                    </button>
                  </td>
                )}
                <td data-label="Action">
                  <InsuranceClaimActions
                    claim={c}
                    canWrite={canWrite}
                    canApprove={!["approved", "partial", "paid", "rejected"].includes(c.status)}
                    canDelete
                    onEdit={() => openEditClaim(c)}
                    onApprove={() => handleApproveClaim(c.id)}
                    onDelete={() => void handleDeleteClaim(c)}
                  />
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {referenceHistoryClaim && (
        <div className="modal-backdrop" onClick={() => setReferenceHistoryClaim(null)}>
          <div
            className="modal-card modal-card-lg reference-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reference-history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Claim {referenceHistoryClaim.claimNo}</span>
                <h2 id="reference-history-title">Reimbursement reference history</h2>
                <p>Received payments recorded for this claim.</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setReferenceHistoryClaim(null)}
                aria-label="Close reference history"
              >
                ×
              </button>
            </div>
            {referenceHistory.length === 0 ? (
              <div className="modal-body">
                <p>No reimbursement history has been recorded for this claim.</p>
              </div>
            ) : (
              <div className="table-wrap reference-history-list">
                <table className="data-table reference-history-table" aria-label={`Reimbursement history for claim ${referenceHistoryClaim.claimNo}`}>
                  <thead>
                    <tr>
                      <th scope="col">Received date</th>
                      <th scope="col">Reference</th>
                      <th scope="col" style={{ textAlign: "right" }}>Amount received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referenceHistory.map((item) => (
                      <tr key={item.id}>
                        <td data-label="Received date">{formatDate(item.paidDate)}</td>
                        <td data-label="Reference">{item.reference || "—"}</td>
                        <td data-label="Amount received" className="numeric" style={{ textAlign: "right" }}>
                          EGP {formatCurrency(Number(item.amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Claim Modal */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Direct Billing Adjudication</span>
                <h2>Submit New Insurance Claim</h2>
                <p>Record a claim submitted to an insurer outside this application.</p>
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
            <form onSubmit={handleCreateClaim} style={{ display: "contents" }}>
              <div className="modal-body">
                {newClaimError && <p role="alert" className="m-error">{newClaimError}</p>}
                <div className="modal-field">
                  <label>
                    Select Patient
                    <span className="modal-field-hint">Primary Insured</span>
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
                  <label htmlFor="new-claim-doctor">
                    Treating Dentist
                    <span className="modal-field-hint">Tracks pending &amp; doctor share</span>
                  </label>
                  <select
                    id="new-claim-doctor"
                    value={newDoctorId}
                    onChange={(e) => setNewDoctorId(e.target.value)}
                    className="modal-select"
                  >
                    <option value="">No assigned dentist</option>
                    {doctors.filter((d) => d.active).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.commissionRate}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Insurance Carrier
                      <span className="modal-field-hint">Payor name</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. AXA Egypt, GlobeMed, Bupa"
                      value={newInsurer}
                      onChange={(e) => setNewInsurer(e.target.value)}
                      className="modal-input"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Member / Policy Card ID
                      <span className="modal-field-hint">Identification #</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. AXA-8849-EG"
                      value={newMemberId}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-field">
                  <label>
                    Claim Amount (EGP)
                    <span className="modal-field-hint">Total requested from insurer</span>
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 5200"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-field">
                  <label>
                    Coverage &amp; Pre-authorization Notes
                    <span className="modal-field-hint">Approval codes, deductibles, co-pay %</span>
                  </label>
                  <textarea
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="modal-textarea"
                    rows={2}
                    placeholder="Pre-authorization ref code, 20% patient co-pay applied, x-rays attached..."
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : "Submit Claim"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingClaim && (
        <div className="modal-backdrop" onClick={() => !editSubmitting && setEditingClaim(null)}>
          <div className="modal-card modal-card-lg" role="dialog" aria-modal="true" aria-labelledby="edit-claim-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Claim record</span>
                <h2 id="edit-claim-title">Edit insurance claim</h2>
                <p>Update the submitted details, insurer response, or claim status.</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setEditingClaim(null)} aria-label="Close dialog" disabled={editSubmitting}>×</button>
            </div>
            <form onSubmit={handleUpdateClaim} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-field">
                  <label htmlFor="edit-patient">Patient</label>
                  <select id="edit-patient" name="patientId" className="modal-select" value={editValues.patientId} onChange={(e) => setEditValues({ ...editValues, patientId: e.target.value })}>
                    <option value="">No linked patient</option>
                    {editingClaim.patientId && !patients.some((patient) => patient.id === editingClaim.patientId) && (
                      <option value={editingClaim.patientId}>{editingClaim.patientName} (archived)</option>
                    )}
                    {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
                  </select>
                </div>
                <div className="modal-field">
                  <label htmlFor="edit-doctor">Treating dentist</label>
                  <select id="edit-doctor" name="doctorId" className="modal-select" value={editValues.doctorId} onChange={(e) => setEditValues({ ...editValues, doctorId: e.target.value })}>
                    <option value="">No assigned dentist</option>
                    {doctors.filter((d) => d.active || d.id === editValues.doctorId).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.commissionRate}%){d.active ? "" : " (inactive)"}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-claim-no">Claim number</label><input id="edit-claim-no" name="claimNo" required className="modal-input" value={editValues.claimNo} onChange={(e) => setEditValues({ ...editValues, claimNo: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-insurance">Insurance provider</label><input id="edit-insurance" name="insurance" required className="modal-input" value={editValues.insurance} onChange={(e) => setEditValues({ ...editValues, insurance: e.target.value })} /></div>
                </div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-member-id">Policy / member ID</label><input id="edit-member-id" name="memberId" className="modal-input" value={editValues.memberId} onChange={(e) => setEditValues({ ...editValues, memberId: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-submitted-date">Submitted date</label><input id="edit-submitted-date" name="submittedDate" type="date" className="modal-input" value={editValues.submittedDate} onChange={(e) => setEditValues({ ...editValues, submittedDate: e.target.value })} /></div>
                </div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-amount">Claimed amount (EGP)</label><input id="edit-amount" name="amount" type="number" min="0" step="0.01" required className="modal-input" value={editValues.amount} onChange={(e) => setEditValues({ ...editValues, amount: e.target.value })} /></div>
                  <div className="modal-field"><label htmlFor="edit-approved-amount">Approved amount (EGP)</label><input id="edit-approved-amount" name="approvedAmount" type="number" min="0" step="0.01" className="modal-input" value={editValues.approvedAmount} onChange={(e) => setEditValues({ ...editValues, approvedAmount: e.target.value })} /></div>
                </div>
                <div className="modal-grid-2">
                  <div className="modal-field"><label htmlFor="edit-status">Status</label><select id="edit-status" name="status" className="modal-select" value={editValues.status} onChange={(e) => setEditValues({ ...editValues, status: e.target.value })}>
                    {[...new Set(["draft", "submitted", "pending", "approved", "partial", "paid", "rejected", editValues.status])].map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}
                  </select></div>
                  <div className="modal-field"><label htmlFor="edit-invoice-id">Linked invoice ID</label><input id="edit-invoice-id" name="invoiceId" className="modal-input" value={editValues.invoiceId} onChange={(e) => setEditValues({ ...editValues, invoiceId: e.target.value })} /></div>
                </div>
                <div className="modal-field"><label htmlFor="edit-rejection-reason">Rejection reason</label><textarea id="edit-rejection-reason" name="rejectionReason" rows={2} className="modal-textarea" value={editValues.rejectionReason} onChange={(e) => setEditValues({ ...editValues, rejectionReason: e.target.value })} /></div>
                <div className="modal-field"><label htmlFor="edit-notes">Coverage and claim notes</label><textarea id="edit-notes" name="notes" rows={3} className="modal-textarea" value={editValues.notes} onChange={(e) => setEditValues({ ...editValues, notes: e.target.value })} /></div>
                {editError && <p role="alert" style={{ color: "var(--clinic-danger, #b42318)", margin: 0 }}>{editError}</p>}
              </div>
              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setEditingClaim(null)} disabled={editSubmitting}>Cancel</button>
                <button type="submit" className="button button-primary" disabled={editSubmitting}>{editSubmitting ? "Saving changes…" : "Save changes"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
