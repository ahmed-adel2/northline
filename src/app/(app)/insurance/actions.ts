"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, insuranceClaims, insuranceReimbursements, patients, staffMembers } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { isDate, str, opt } from "@/lib/form";
import { generateRefCode, todayISO } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOCTOR_ROLES = ["dentist", "owner"] as const;

export async function createInsuranceClaim(formData: FormData) {
  const s = await requirePerm("invoices:write");
  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const insurance = str(formData, "insurance");
  const memberId = opt(formData, "memberId");
  const amountText = str(formData, "amount");
  const amount = Number(amountText);
  const notes = opt(formData, "notes");
  if (!insurance || insurance.length > 120) {
    return { ok: false, error: "Enter an insurance provider name up to 120 characters." };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(amountText) || !Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    return { ok: false, error: "Enter a claim amount greater than zero with no more than two decimal places." };
  }
  if ((memberId && memberId.length > 100) || (notes && notes.length > 1000)) {
    return { ok: false, error: "Member ID or notes exceed the allowed length." };
  }

  const db = getDb();
  if (doctorId) {
    if (!UUID.test(doctorId)) return { ok: false, error: "Select a valid treating dentist." };
    const [doctor] = await db.select({ id: staffMembers.id }).from(staffMembers)
      .where(and(
        eq(staffMembers.id, doctorId),
        inArray(staffMembers.role, DOCTOR_ROLES),
        eq(staffMembers.active, true),
      ))
      .limit(1);
    if (!doctor) return { ok: false, error: "Select an active dentist on file." };
  }
  let patientName = "Patient";
  if (patientId) {
    const [p] = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
    if (!p) return { ok: false, error: "Select a patient on file." };
    patientName = p.fullName;
  }

  const claimNo = generateRefCode("CLM");
  const submittedDate = todayISO();

  const [created] = await db
    .insert(insuranceClaims)
    .values({
      claimNo,
      patientId: patientId || null,
      patientName,
      doctorId,
      insurance,
      memberId,
      submittedDate,
      amount: String(amount),
      status: "submitted",
      notes,
    })
    .returning();

  await logAudit(s, { action: "create", entity: "insurance_claim", entityId: created.id, after: created });
  revalidatePath("/insurance");
  revalidatePath("/analytics");
  return { ok: true, data: created };
}

export async function approveInsuranceClaim(claimId: string) {
  const s = await requirePerm("invoices:write");
  const db = getDb();

  const [claim] = await db.select().from(insuranceClaims).where(eq(insuranceClaims.id, claimId)).limit(1);
  if (!claim) return { ok: false, error: "Claim not found" };
  if (claim.status === "approved" || claim.status === "rejected") {
    return { ok: false, error: "This claim has already been resolved." };
  }
  if (Number(claim.amount) <= 0) return { ok: false, error: "A claim must have an amount greater than zero before approval." };

  const [updated] = await db
    .update(insuranceClaims)
    .set({
      status: "approved",
      approvedAmount: claim.amount,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(insuranceClaims.id, claimId))
    .returning();

  await logAudit(s, {
    action: "approve",
    entity: "insurance_claim",
    entityId: claimId,
    before: { status: claim.status },
    after: { status: "approved", approvedAmount: claim.amount },
  });

  revalidatePath("/insurance");
  revalidatePath("/analytics");
  return { ok: true, data: updated };
}

export async function updateInsuranceClaim(claimId: string, formData: FormData) {
  const s = await requirePerm("invoices:write");
  const db = getDb();

  const [claim] = await db.select().from(insuranceClaims).where(eq(insuranceClaims.id, claimId)).limit(1);
  if (!claim) return { ok: false, error: "Claim not found" };

  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const claimNo = str(formData, "claimNo");
  const insurance = str(formData, "insurance");
  const memberId = opt(formData, "memberId");
  const submittedDate = opt(formData, "submittedDate");
  const amountValue = Number(str(formData, "amount"));
  const approvedAmountValue = opt(formData, "approvedAmount");
  const approvedAmount = approvedAmountValue ? Number(approvedAmountValue) : null;
  const status = str(formData, "status");
  const rejectionReason = opt(formData, "rejectionReason");
  const notes = opt(formData, "notes");
  const invoiceId = opt(formData, "invoiceId");
  const allowedStatuses = ["draft", "submitted", "pending", "approved", "partial", "paid", "rejected"];

  if (!claimNo || !insurance) return { ok: false, error: "Claim number and insurance provider are required." };
  if (!Number.isFinite(amountValue) || amountValue < 0) return { ok: false, error: "Enter a valid claim amount of zero or more." };
  if (approvedAmount !== null && (!Number.isFinite(approvedAmount) || approvedAmount < 0)) {
    return { ok: false, error: "Enter a valid approved amount of zero or more, or leave it blank." };
  }
  if (approvedAmount !== null && approvedAmount > amountValue) {
    return { ok: false, error: "The approved amount cannot exceed the submitted claim amount." };
  }
  if (!allowedStatuses.includes(status)) return { ok: false, error: "Choose a valid claim status." };
  if ((status === "approved" || status === "partial" || status === "paid") && approvedAmount === null) {
    return { ok: false, error: "Enter the approved amount before setting this claim to approved, partial, or paid." };
  }
  if (submittedDate && !/^\d{4}-\d{2}-\d{2}$/.test(submittedDate)) {
    return { ok: false, error: "Enter a valid submitted date." };
  }

  const [patient] = patientId
    ? await db.select({ id: patients.id, name: patients.fullName }).from(patients).where(eq(patients.id, patientId)).limit(1)
    : [];
  if (patientId && !patient) return { ok: false, error: "Select a patient on file." };

  if (doctorId) {
    if (!UUID.test(doctorId)) return { ok: false, error: "Select a valid treating dentist." };
    const [doctor] = await db.select({ id: staffMembers.id }).from(staffMembers)
      .where(and(
        eq(staffMembers.id, doctorId),
        inArray(staffMembers.role, DOCTOR_ROLES),
        claim.doctorId === doctorId ? undefined : eq(staffMembers.active, true),
      ))
      .limit(1);
    if (!doctor) return { ok: false, error: "Select an active dentist on file." };
  }

  const changes = {
    claimNo,
    patientId: patientId || null,
    patientName: patient?.name ?? claim.patientName,
    doctorId,
    insurance,
    memberId,
    submittedDate,
    amount: String(amountValue),
    approvedAmount: approvedAmount === null ? null : String(approvedAmount),
    approvedAt: status === "approved" || status === "partial" || status === "paid"
      ? claim.approvedAt ?? new Date()
      : null,
    status,
    rejectionReason,
    notes,
    invoiceId,
    updatedAt: new Date(),
  };
  const result = await db.transaction(async (tx) => {
    const [lockedClaim] = await tx.select().from(insuranceClaims)
      .where(eq(insuranceClaims.id, claimId)).for("update").limit(1);
    if (!lockedClaim) return { error: "Claim not found." };
    const [reimbursementTotal] = await tx.select({
      amount: sql<string>`COALESCE(SUM(${insuranceReimbursements.amount}), 0)::numeric(12,2)::text`,
    }).from(insuranceReimbursements)
      .where(eq(insuranceReimbursements.claimId, claimId));
    const alreadyReimbursed = Number(reimbursementTotal?.amount ?? 0);
    if (alreadyReimbursed > 0 &&
      ((status !== "approved" && status !== "partial" && status !== "paid") || approvedAmount === null || approvedAmount < alreadyReimbursed)) {
      return { error: "The updated status and approved amount cannot be lower than reimbursements already recorded." };
    }
    const [updated] = await tx.update(insuranceClaims).set({
      ...changes,
      approvedAt: status === "approved" || status === "partial" || status === "paid"
        ? lockedClaim.approvedAt ?? new Date()
        : null,
    }).where(eq(insuranceClaims.id, claimId)).returning();
    return { updated, before: lockedClaim };
  });
  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(s, { action: "update", entity: "insurance_claim", entityId: claimId, before: result.before, after: result.updated });
  revalidatePath("/insurance");
  revalidatePath("/analytics");
  return { ok: true, data: result.updated };
}

export async function deleteInsuranceClaim(claimId: string) {
  const session = await requirePerm("invoices:write");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claimId)) {
    return { ok: false, error: "Select a valid insurance claim." };
  }

  const result = await getDb().transaction(async (tx) => {
    const [claim] = await tx.select().from(insuranceClaims)
      .where(eq(insuranceClaims.id, claimId)).for("update").limit(1);
    if (!claim) return { error: "Claim not found. Refresh and try again." };

    const deletedReimbursements = await tx.delete(insuranceReimbursements)
      .where(eq(insuranceReimbursements.claimId, claimId))
      .returning();

    const [deleted] = await tx.delete(insuranceClaims)
      .where(eq(insuranceClaims.id, claimId))
      .returning();
    return { deleted, deletedReimbursements };
  });

  if ("error" in result) return { ok: false, error: result.error };
  if (!result.deleted) return { ok: false, error: "Claim could not be deleted." };

  await logAudit(session, {
    action: "delete",
    entity: "insurance_claim",
    entityId: result.deleted.id,
    before: {
      claim: result.deleted,
      reimbursementsDeleted: result.deletedReimbursements.length,
    },
  });
  revalidatePath("/insurance");
  revalidatePath("/analytics");
  return { ok: true, data: { id: result.deleted.id } };
}

export async function recordInsuranceReimbursement(formData: FormData) {
  const session = await requirePerm("expenses:write");
  const claimId = str(formData, "claimId");
  const paidDate = str(formData, "paidDate");
  const amount = Number(str(formData, "amount"));
  const reference = opt(formData, "reference");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claimId)) {
    return { ok: false, error: "Select a valid insurance claim." };
  }
  if (!isDate(paidDate) || paidDate > todayISO()) {
    return { ok: false, error: "Enter a valid reimbursement date that is not in the future." };
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    return { ok: false, error: "Enter a reimbursement amount greater than zero." };
  }
  if (reference && reference.length > 100) return { ok: false, error: "The reference must be 100 characters or fewer." };

  const result = await getDb().transaction(async (tx) => {
    const [claim] = await tx.select().from(insuranceClaims)
      .where(eq(insuranceClaims.id, claimId)).for("update").limit(1);
    if (!claim) return { error: "Claim not found." };
    if (!["approved", "partial"].includes(claim.status) || !claim.approvedAmount) {
      return { error: "Record reimbursements only after the claim has an approved amount." };
    }

    const [alreadyPaid] = await tx.select({
      amount: sql<string>`COALESCE(SUM(${insuranceReimbursements.amount}), 0)::numeric(12,2)::text`,
    }).from(insuranceReimbursements)
      .where(eq(insuranceReimbursements.claimId, claimId));
    const remaining = Number(claim.approvedAmount) - Number(alreadyPaid?.amount ?? 0);
    if (amount > remaining) {
      return { error: `This reimbursement exceeds the approved amount. Remaining approved balance: ${remaining.toFixed(2)}.` };
    }

    const [created] = await tx.insert(insuranceReimbursements).values({
      claimId,
      paidDate,
      amount: amount.toFixed(2),
      reference,
      recordedBy: session.staffId,
    }).returning();
    const nextClaimStatus = remaining - amount <= 0.005 ? "paid" : claim.status;
    if (nextClaimStatus !== claim.status) {
      await tx.update(insuranceClaims).set({
        status: nextClaimStatus,
        updatedAt: new Date(),
      }).where(eq(insuranceClaims.id, claimId));
    }
    return { created, nextClaimStatus };
  });
  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "record_reimbursement",
    entity: "insurance_reimbursement",
    entityId: result.created.id,
    after: { ...result.created, claimStatus: result.nextClaimStatus },
  });
  revalidatePath("/insurance");
  revalidatePath("/analytics");
  return { ok: true, data: result.created, claimStatus: result.nextClaimStatus };
}
