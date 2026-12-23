import { and, eq, gte, inArray, notInArray } from "drizzle-orm";
import {
  getDb,
  appointments,
  expenses,
  insuranceClaims,
  insuranceReimbursements,
  invoices,
  staffMembers,
} from "@/db";
import { addDays, clinicDateKey, todayISO } from "@/lib/format";

export type AnalyticsRange = "daily" | "weekly" | "monthly" | "yearly" | "all";

export interface AnalyticsBucket {
  key: string;
  label: string;
  billed: number;
  patientPaid: number;
  approved: number;
  reimbursed: number;
  expenses: number;
}

export interface AnalyticsData {
  range: AnalyticsRange;
  periodLabel: string;
  buckets: AnalyticsBucket[];
  totalBilled: number;
  totalPatientPaid: number;
  totalApproved: number;
  totalReimbursed: number;
  totalExpenses: number;
  netCashAfterExpenses: number;
  appointmentStats: {
    total: number;
    scheduled: number;
    confirmed: number;
    checkedIn: number;
    inProgress: number;
    completed: number;
    noShow: number;
    cancelled: number;
  };
  topProcedures: Array<{ procedure: string; count: number; revenue: number }>;
  doctorShares: Array<{
    doctorId: string;
    doctorName: string;
    commissionRate: number;
    confirmedPaid: number;
    pendingPayment: number;
    doctorShare: number;
    pendingShare: number;
  }>;
}

const VALID_RANGES = new Set<AnalyticsRange>(["daily", "weekly", "monthly", "yearly", "all"]);

export function parseAnalyticsRange(value?: string | string[]): AnalyticsRange {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw && VALID_RANGES.has(raw as AnalyticsRange)) {
    return raw as AnalyticsRange;
  }
  return "monthly";
}

function getStartDateForRange(range: AnalyticsRange, todayIso: string): string | null {
  switch (range) {
    case "daily":
      return addDays(todayIso, -13); // last 14 days
    case "weekly":
      return addDays(todayIso, -7 * 11); // last 12 weeks
    case "monthly": {
      const [year, month] = todayIso.split("-").map(Number);
      const d = new Date(Date.UTC(year, month - 1 - 11, 1));
      return d.toISOString().slice(0, 10); // last 12 months
    }
    case "yearly": {
      const year = Number(todayIso.slice(0, 4));
      return `${year - 4}-01-01`; // last 5 years
    }
    case "all":
      return null;
  }
}

function getPeriodLabel(range: AnalyticsRange): string {
  switch (range) {
    case "daily":
      return "Last 14 days";
    case "weekly":
      return "Last 12 weeks";
    case "monthly":
      return "Last 12 months";
    case "yearly":
      return "Last 5 years";
    case "all":
      return "All history";
  }
}

function getBucketKeyAndLabel(dateStr: string, range: AnalyticsRange): { key: string; label: string } {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return { key: dateStr, label: dateStr };
  }

  if (range === "daily") {
    const key = dateStr;
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    return { key, label };
  }

  if (range === "weekly") {
    // Monday-based week start in UTC to avoid local-TZ off-by-one shifts
    const day = d.getUTCDay();
    const diff = (day + 6) % 7;
    const weekStart = new Date(d);
    weekStart.setUTCDate(d.getUTCDate() - diff);
    const key = weekStart.toISOString().slice(0, 10);
    const label = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    return { key, label: `Wk ${label}` };
  }

  if (range === "monthly" || range === "all") {
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
    return { key, label };
  }

  // yearly
  const key = String(d.getUTCFullYear());
  return { key, label: key };
}

export async function getAnalyticsData(range: AnalyticsRange): Promise<AnalyticsData> {
  const db = getDb();
  const startIso = getStartDateForRange(range, todayISO());

  const invoiceFilter = and(
    startIso ? gte(invoices.issueDate, startIso) : undefined,
    notInArray(invoices.status, ["draft", "voided"]),
  );
  const claimFilter = and(
    inArray(insuranceClaims.status, ["approved", "partial", "paid"]),
    startIso ? gte(insuranceClaims.approvedAt, new Date(`${startIso}T00:00:00.000Z`)) : undefined,
  );
  const reimbursementFilter = startIso ? gte(insuranceReimbursements.paidDate, startIso) : undefined;
  const expenseFilter = startIso ? gte(expenses.expenseDate, startIso) : undefined;
  const appointmentFilter = startIso ? gte(appointments.apptDate, startIso) : undefined;

  const [invoiceRows, claimRows, reimbursementRows, expenseRows, doctorClaimRows, allReimbursementRows] = await Promise.all([
    db.select({
      issueDate: invoices.issueDate,
      total: invoices.total,
      paid: invoices.paid,
      doctorId: invoices.doctorId,
      doctorName: staffMembers.fullName,
      commissionRate: staffMembers.commissionRate,
    }).from(invoices)
      .leftJoin(staffMembers, eq(invoices.doctorId, staffMembers.id))
      .where(invoiceFilter),
    db.select({
      approvedAt: insuranceClaims.approvedAt,
      amount: insuranceClaims.amount,
      approvedAmount: insuranceClaims.approvedAmount,
    }).from(insuranceClaims).where(claimFilter),
    db.select({
      paidDate: insuranceReimbursements.paidDate,
      amount: insuranceReimbursements.amount,
    }).from(insuranceReimbursements).where(reimbursementFilter),
    db.select({
      expenseDate: expenses.expenseDate,
      amount: expenses.amount,
    }).from(expenses).where(expenseFilter),
    db.select({
      id: insuranceClaims.id,
      doctorId: insuranceClaims.doctorId,
      doctorName: staffMembers.fullName,
      commissionRate: staffMembers.commissionRate,
      amount: insuranceClaims.amount,
      approvedAmount: insuranceClaims.approvedAmount,
      status: insuranceClaims.status,
      submittedDate: insuranceClaims.submittedDate,
    }).from(insuranceClaims)
      .innerJoin(staffMembers, eq(insuranceClaims.doctorId, staffMembers.id))
      .where(and(
        notInArray(insuranceClaims.status, ["draft", "rejected"]),
        startIso ? gte(insuranceClaims.submittedDate, startIso) : undefined,
      )),
    db.select({
      claimId: insuranceReimbursements.claimId,
      amount: insuranceReimbursements.amount,
    }).from(insuranceReimbursements),
  ]);
  const [appointmentRows] = await Promise.all([
    db.select({
      procedure: appointments.procedure,
      status: appointments.status,
      amount: appointments.amount,
    }).from(appointments).where(appointmentFilter),
  ]);

  const bucketMap = new Map<string, AnalyticsBucket>();
  const bucketFor = (date: string) => {
    const { key, label } = getBucketKeyAndLabel(date, range);
    let bucket = bucketMap.get(key);
    if (!bucket) {
      bucket = { key, label, billed: 0, patientPaid: 0, approved: 0, reimbursed: 0, expenses: 0 };
      bucketMap.set(key, bucket);
    }
    return bucket;
  };

  for (const inv of invoiceRows) {
    const bucket = bucketFor(inv.issueDate);
    bucket.billed += Number(inv.total ?? 0);
    bucket.patientPaid += Number(inv.paid ?? 0);
  }

  for (const claim of claimRows) {
    const approved = Number(claim.approvedAmount ?? 0);
    if (approved <= 0) continue;
    const bucket = claim.approvedAt
      ? bucketFor(clinicDateKey(claim.approvedAt))
      : range === "all"
        ? bucketFor("undated")
        : null;
    if (bucket) bucket.approved += approved;
  }

  for (const reimbursement of reimbursementRows) {
    bucketFor(reimbursement.paidDate).reimbursed += Number(reimbursement.amount ?? 0);
  }

  for (const expense of expenseRows) {
    bucketFor(expense.expenseDate).expenses += Number(expense.amount ?? 0);
  }

  const buckets = Array.from(bucketMap.values()).sort((a, b) => a.key.localeCompare(b.key));

  const totalBilled = buckets.reduce((s, b) => s + b.billed, 0);
  const totalPatientPaid = buckets.reduce((s, b) => s + b.patientPaid, 0);
  const totalApproved = buckets.reduce((s, b) => s + b.approved, 0);
  const totalReimbursed = buckets.reduce((s, b) => s + b.reimbursed, 0);
  const totalExpenses = buckets.reduce((s, b) => s + b.expenses, 0);
  const netCashAfterExpenses = totalPatientPaid + totalReimbursed - totalExpenses;

  const doctorShareMap = new Map<string, {
    doctorId: string;
    doctorName: string;
    commissionRate: number;
    confirmedPaid: number;
    pendingPayment: number;
  }>();
  for (const invoice of invoiceRows) {
    if (!invoice.doctorId || !invoice.doctorName) continue;
    const total = Math.max(0, Number(invoice.total ?? 0));
    const paid = Math.min(total, Math.max(0, Number(invoice.paid ?? 0)));
    const pending = Math.max(0, total - paid);
    const current = doctorShareMap.get(invoice.doctorId) ?? {
      doctorId: invoice.doctorId,
      doctorName: invoice.doctorName,
      commissionRate: Number(invoice.commissionRate ?? 0),
      confirmedPaid: 0,
      pendingPayment: 0,
    };
    current.confirmedPaid += paid;
    current.pendingPayment += pending;
    doctorShareMap.set(invoice.doctorId, current);
  }
  const reimbursedByClaimId = new Map<string, number>();
  for (const row of allReimbursementRows) {
    reimbursedByClaimId.set(row.claimId, (reimbursedByClaimId.get(row.claimId) ?? 0) + Number(row.amount ?? 0));
  }
  for (const claim of doctorClaimRows) {
    if (!claim.doctorId) continue;
    const claimed = Math.max(0, Number(claim.amount ?? 0));
    const approved = claim.approvedAmount !== null ? Math.max(0, Number(claim.approvedAmount)) : claimed;
    const received = Math.max(0, reimbursedByClaimId.get(claim.id) ?? 0);
    const pending =
      claim.status === "approved" || claim.status === "partial" || claim.status === "paid"
        ? Math.max(0, approved - received)
        : claimed;
    const current = doctorShareMap.get(claim.doctorId) ?? {
      doctorId: claim.doctorId,
      doctorName: claim.doctorName,
      commissionRate: Number(claim.commissionRate ?? 0),
      confirmedPaid: 0,
      pendingPayment: 0,
    };
    current.confirmedPaid += received;
    current.pendingPayment += pending;
    doctorShareMap.set(claim.doctorId, current);
  }
  const doctorShares = Array.from(doctorShareMap.values())
    .map((doctor) => ({
      ...doctor,
      confirmedPaid: Number(doctor.confirmedPaid.toFixed(2)),
      pendingPayment: Number(doctor.pendingPayment.toFixed(2)),
      doctorShare: Number(((doctor.confirmedPaid * doctor.commissionRate) / 100).toFixed(2)),
      pendingShare: Number(((doctor.pendingPayment * doctor.commissionRate) / 100).toFixed(2)),
    }))
    .sort((a, b) => b.doctorShare - a.doctorShare || b.pendingShare - a.pendingShare);

  const scheduled = appointmentRows.filter((a) => a.status === "scheduled").length;
  const confirmed = appointmentRows.filter((a) => a.status === "confirmed").length;
  const checkedIn = appointmentRows.filter((a) => a.status === "checked-in").length;
  const inProgress = appointmentRows.filter((a) => a.status === "in-progress").length;
  const completed = appointmentRows.filter((a) => a.status === "completed").length;
  const noShow = appointmentRows.filter((a) => a.status === "no-show").length;
  const cancelled = appointmentRows.filter((a) => a.status === "cancelled").length;

  const procedureRevenue: Record<string, { count: number; revenue: number }> = {};
  for (const appt of appointmentRows) {
    const cur = procedureRevenue[appt.procedure] ?? { count: 0, revenue: 0 };
    cur.count += 1;
    cur.revenue += Number(appt.amount ?? 0);
    procedureRevenue[appt.procedure] = cur;
  }
  const topProcedures = Object.entries(procedureRevenue)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 5)
    .map(([procedure, { count, revenue }]) => ({ procedure, count, revenue }));

  return {
    range,
    periodLabel: getPeriodLabel(range),
    buckets,
    totalBilled,
    totalPatientPaid,
    totalApproved,
    totalReimbursed,
    totalExpenses,
    netCashAfterExpenses,
    appointmentStats: {
      total: appointmentRows.length,
      scheduled,
      confirmed,
      checkedIn,
      inProgress,
      completed,
      noShow,
      cancelled,
    },
    topProcedures,
    doctorShares,
  };
}
