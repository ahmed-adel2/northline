"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, invoices, patients, staffMembers } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { str, opt } from "@/lib/form";
import { generateRefCode, todayISO } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOCTOR_ROLES = ["dentist", "owner"] as const;

export async function createInvoice(formData: FormData) {
  const s = await requirePerm("invoices:write");
  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const subtotalRaw = str(formData, "subtotal");
  const subtotal = Number(subtotalRaw);
  const vatSelection = formData.get("includeVat");
  const dueDate = str(formData, "dueDate");
  const insurance = opt(formData, "insurance");
  const notes = opt(formData, "notes");

  if (!subtotalRaw || !Number.isFinite(subtotal) || subtotal <= 0 || subtotal > 1000000000) {
    return { ok: false, error: "Enter a subtotal greater than zero." };
  }
  if (vatSelection !== null && vatSelection !== "true" && vatSelection !== "false") {
    return { ok: false, error: "Choose whether VAT applies to this invoice." };
  }
  const tax = vatSelection !== "false" ? Math.round(subtotal * 0.14) : 0;
  const total = subtotal + tax;

  const db = getDb();
  if (doctorId) {
    if (!UUID.test(doctorId)) return { ok: false, error: "Select a valid treating doctor." };
    const [doctor] = await db.select({ id: staffMembers.id }).from(staffMembers)
      .where(and(
        eq(staffMembers.id, doctorId),
        inArray(staffMembers.role, DOCTOR_ROLES),
        eq(staffMembers.active, true),
      ))
      .limit(1);
    if (!doctor) return { ok: false, error: "Select an active doctor on file." };
  }

  let patientName = "Patient";
  if (patientId) {
    const [p] = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
    if (p) patientName = p.fullName;
  }

  const invoiceNo = generateRefCode("INV");
  const issueDate = todayISO();
  const items = [
    { description: "Dental Procedure Consultation & Service", quantity: 1, unitPrice: subtotal, total: subtotal },
  ];

  const [created] = await db
    .insert(invoices)
    .values({
      invoiceNo,
      patientId: patientId || null,
      patientName,
      doctorId,
      status: "issued",
      issueDate,
      dueDate,
      items,
      subtotal: String(subtotal),
      discount: "0",
      tax: String(tax),
      total: String(total),
      paid: "0",
      balance: String(total),
      insurance,
      notes,
    })
    .returning();

  await logAudit(s, { action: "create", entity: "invoice", entityId: created.id, after: created });
  revalidatePath("/invoices");
  revalidatePath("/analytics");
  revalidatePath("/staff");
  return { ok: true, data: created };
}

export async function recordInvoicePayment(invoiceId: string, amount: number, paymentMethod: string) {
  const s = await requirePerm("invoices:write");
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Invalid payment amount" };
  if (!UUID.test(invoiceId)) return { ok: false, error: "Select a valid invoice." };

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [inv] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for("update").limit(1);
    if (!inv) return { error: "Invoice not found" };

    const total = parseFloat(inv.total) || 0;
    const paid = parseFloat(inv.paid) || 0;
    const newPaid = paid + amount;
    const newBalance = Math.max(0, total - newPaid);
    const newStatus = newBalance === 0 ? "paid" : "partial";

    const [updated] = await tx
      .update(invoices)
      .set({
        paid: String(newPaid),
        balance: String(newBalance),
        status: newStatus,
        paymentMethod,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, invoiceId))
      .returning();

    return { inv, updated, newPaid, newBalance, newStatus };
  });

  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(s, {
    action: "payment_confirmation",
    entity: "invoice",
    entityId: invoiceId,
    before: { paid: result.inv.paid, balance: result.inv.balance, status: result.inv.status },
    after: { payment: amount, newPaid: result.newPaid, newBalance: result.newBalance, status: result.newStatus, paymentMethod },
  });

  revalidatePath("/invoices");
  revalidatePath("/analytics");
  return { ok: true, data: result.updated };
}

export async function updateInvoice(invoiceId: string, formData: FormData) {
  const s = await requirePerm("invoices:write");
  const db = getDb();
  const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  if (!invoice) return { ok: false, error: "Invoice not found" };

  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const invoiceNo = str(formData, "invoiceNo");
  const issueDate = str(formData, "issueDate");
  const dueDate = str(formData, "dueDate");
  const subtotal = Number(str(formData, "subtotal"));
  const discount = Number(str(formData, "discount"));
  const tax = Number(str(formData, "tax"));
  const status = str(formData, "status");
  const insurance = opt(formData, "insurance");
  const insuranceClaim = opt(formData, "insuranceClaim");
  const notes = opt(formData, "notes");
  const statuses = ["draft", "issued", "partial", "paid", "overdue"];
  if (!invoiceNo || !issueDate || !dueDate) return { ok: false, error: "Invoice number and both dates are required." };
  if (![subtotal, discount, tax].every(Number.isFinite) || subtotal < 0 || discount < 0 || tax < 0 || discount > subtotal) {
    return { ok: false, error: "Enter valid amounts. Discount cannot exceed subtotal." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return { ok: false, error: "Enter valid invoice dates." };
  }
  if (!statuses.includes(status)) return { ok: false, error: "Choose a valid invoice status." };

  if (doctorId) {
    if (!UUID.test(doctorId)) return { ok: false, error: "Select a valid treating doctor." };
    const [doctor] = await db.select({ id: staffMembers.id }).from(staffMembers)
      .where(and(
        eq(staffMembers.id, doctorId),
        inArray(staffMembers.role, DOCTOR_ROLES),
        invoice.doctorId === doctorId ? undefined : eq(staffMembers.active, true),
      ))
      .limit(1);
    if (!doctor) return { ok: false, error: "Select an active doctor on file." };
  }

  const [patient] = patientId
    ? await db.select({ id: patients.id, name: patients.fullName }).from(patients).where(eq(patients.id, patientId)).limit(1)
    : [];
  if (patientId && !patient) return { ok: false, error: "Select a patient on file." };

  const total = subtotal - discount + tax;
  const paid = Number(invoice.paid) || 0;
  if (total < paid) return { ok: false, error: "Total cannot be less than the amount already paid." };
  const balance = total - paid;
  const resolvedStatus = balance === 0 && paid > 0 ? "paid" : paid > 0 && status === "issued" ? "partial" : status;
  const [updated] = await db.update(invoices).set({
    invoiceNo,
    patientId: patientId || null,
    patientName: patient?.name ?? invoice.patientName,
    doctorId,
    issueDate,
    dueDate,
    subtotal: String(subtotal),
    discount: String(discount),
    tax: String(tax),
    total: String(total),
    balance: String(balance),
    status: resolvedStatus,
    insurance,
    insuranceClaim,
    notes,
    updatedAt: new Date(),
  }).where(eq(invoices.id, invoiceId)).returning();

  await logAudit(s, { action: "update", entity: "invoice", entityId: invoiceId, before: invoice, after: updated });
  revalidatePath("/invoices");
  revalidatePath("/analytics");
  revalidatePath("/staff");
  return { ok: true, data: updated };
}

export async function deleteInvoice(invoiceId: string) {
  const session = await requirePerm("invoices:write");
  if (!UUID.test(invoiceId)) return { ok: false, error: "Select a valid invoice." };

  const [deleted] = await getDb().delete(invoices)
    .where(eq(invoices.id, invoiceId))
    .returning();
  if (!deleted) return { ok: false, error: "Invoice not found. Refresh and try again." };

  await logAudit(session, {
    action: "delete",
    entity: "invoice",
    entityId: deleted.id,
    before: deleted,
  });
  revalidatePath("/invoices");
  revalidatePath("/analytics");
  revalidatePath("/staff");
  return { ok: true, data: { id: deleted.id } };
}

export async function logReportExport(reportType: string, filterSummary?: string) {
  const s = await requirePerm("reports:export");
  await logAudit(s, {
    action: "export_report_excel",
    entity: "report",
    after: { reportType, filterSummary, timestamp: new Date().toISOString() },
  });
  return { ok: true };
}
