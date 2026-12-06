import { and, eq, gte, inArray, notInArray } from "drizzle-orm";
import {
  getDb,
  appointments,
  expenses,
  insuranceClaims,
  insuranceReimbursements,
  invoices,
  patients,
  staffMembers,
} from "@/db";
import { clinicDateKey } from "@/lib/format";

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
  patientStats: {
    total: number;
    active: number;
    overdue: number;
    inactive: number;
  };
  topProcedures: Array<{ procedure: string; count: number }>;
  doctorShares: Array<{
    doctorId: string;
    doctorName: string;
    commissionRate: number;
    invoiceTotal: number;
    doctorShare: number;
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

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getStartDateForRange(range: AnalyticsRange, now: Date): Date | null {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  switch (range) {
    case "daily":
      d.setDate(d.getDate() - 13); // last 14 days
      return d;
    case "weekly":
      d.setDate(d.getDate() - 7 * 11); // last 12 weeks
      return d;
    case "monthly":
      d.setMonth(d.getMonth() - 11, 1); // last 12 months
      return d;
    case "yearly":
      d.setFullYear(d.getFullYear() - 4, 0, 1); // last 5 years
      return d;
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
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { key: dateStr, label: dateStr };
  }

  if (range === "daily") {
    const key = dateStr;
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { key, label };
  }

  if (range === "weekly") {
    // Monday-based week start
    const day = d.getDay();
    const diff = (day + 6) % 7;
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - diff);
    const key = toIsoDate(weekStart);
    const label = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { key, label: `Wk ${label}` };
  }

  if (range === "monthly" || range === "all") {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    return { key, label };
  }

  // yearly
  const key = String(d.getFullYear());
  return { key, label: key };
}

export async function getAnalyticsData(range: AnalyticsRange): Promise<AnalyticsData> {
  const db = getDb();
  const now = new Date();
  const startDate = getStartDateForRange(range, now);
  const startIso = startDate ? toIsoDate(startDate) : null;

  const invoiceFilter = and(
    startIso ? gte(invoices.issueDate, startIso) : undefined,
    notInArray(invoices.status, ["draft", "voided"]),
  );
  const claimFilter = and(
    inArray(insuranceClaims.status, ["approved", "partial"]),
    startIso ? gte(insuranceClaims.approvedAt, new Date(`${startIso}T00:00:00.000Z`)) : undefined,
  );
  const reimbursementFilter = startIso ? gte(insuranceReimbursements.paidDate, startIso) : undefined;
  const expenseFilter = startIso ? gte(expenses.expenseDate, startIso) : undefined;
  const appointmentFilter = startIso ? gte(appointments.apptDate, startIso) : undefined;

  const [invoiceRows, claimRows, reimbursementRows, expenseRows] = await Promise.all([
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
  ]);
  const [appointmentRows, patientRows] = await Promise.all([
    db.select({
      procedure: appointments.procedure,
      status: appointments.status,
    }).from(appointments).where(appointmentFilter),
    db.select({ status: patients.status }).from(patients),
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

  const procedureCounts: Record<string, number> = {};
  for (const appt of appointmentRows) {
    if (appt.status === "completed") {
      procedureCounts[appt.procedure] = (procedureCounts[appt.procedure] ?? 0) + 1;
    }
  }
  const topProcedures = Object.entries(procedureCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([procedure, count]) => ({ procedure, count }));

  const doctorShareMap = new Map<string, {
    doctorId: string;
    doctorName: string;
    commissionRate: number;
    invoiceTotal: number;
  }>();
  for (const invoice of invoiceRows) {
    if (!invoice.doctorId || !invoice.doctorName) continue;
    const current = doctorShareMap.get(invoice.doctorId) ?? {
      doctorId: invoice.doctorId,
      doctorName: invoice.doctorName,
      commissionRate: Number(invoice.commissionRate ?? 0),
      invoiceTotal: 0,
    };
    current.invoiceTotal += Number(invoice.total ?? 0);
    doctorShareMap.set(invoice.doctorId, current);
  }
  const doctorShares = Array.from(doctorShareMap.values())
    .map((doctor) => ({
      ...doctor,
      invoiceTotal: Number(doctor.invoiceTotal.toFixed(2)),
      doctorShare: Number(((doctor.invoiceTotal * doctor.commissionRate) / 100).toFixed(2)),
    }))
    .sort((a, b) => b.doctorShare - a.doctorShare);

  const active = patientRows.filter((p) => p.status === "active").length;
  const overdue = patientRows.filter((p) => p.status === "overdue").length;
  const inactive = patientRows.filter((p) => p.status === "inactive").length;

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
    patientStats: {
      total: patientRows.length,
      active,
      overdue,
      inactive,
    },
    topProcedures,
    doctorShares,
  };
}
