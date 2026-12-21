"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, treatmentPlans, patients, staffMembers, treatmentPlanApprovals } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { str, opt } from "@/lib/form";
import { generateRefCode, todayISO } from "@/lib/format";

export interface PlanItem {
  tooth?: string;
  procedure: string;
  quantity: number;
  unitPrice: number;
  status: string;
  notes?: string;
}

function getPlanItemsTotalCents(items: PlanItem[]) {
  let totalCents = 0;
  for (const item of items) {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    const lineTotalCents = quantity * Math.round(unitPrice * 100);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      !Number.isSafeInteger(lineTotalCents) ||
      !Number.isSafeInteger(totalCents + lineTotalCents)
    ) {
      return null;
    }
    totalCents += lineTotalCents;
  }
  return totalCents;
}

export async function createTreatmentPlan(formData: FormData) {
  const s = await requirePerm("treatment_plans:write");
  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const procedure = str(formData, "procedure");
  const tooth = opt(formData, "tooth");
  const unitPrice = parseFloat(str(formData, "unitPrice")) || 0;
  const notes = opt(formData, "notes") || "";

  const db = getDb();
  if (!doctorId) return { ok: false, error: "Select an active dentist for this plan." };
  const [dentist] = await db
    .select()
    .from(staffMembers)
    .where(and(
      eq(staffMembers.id, doctorId),
      eq(staffMembers.active, true),
      eq(staffMembers.role, "dentist"),
    ))
    .limit(1);
  if (!dentist) return { ok: false, error: "Select an active dentist for this plan." };

  let patientName = "Patient";
  if (patientId) {
    const [p] = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
    if (p) patientName = p.fullName;
  }

  const doctorName = dentist.fullName;
  const planNo = generateRefCode("TP");

  const items: PlanItem[] = [
    {
      tooth: tooth || undefined,
      procedure,
      quantity: 1,
      unitPrice,
      status: "pending",
    },
  ];

  const [created] = await db
    .insert(treatmentPlans)
    .values({
      planNo,
      patientId: patientId || null,
      patientName,
      doctorId: doctorId || null,
      doctorName,
      status: "presented",
      createdDate: todayISO(),
      items,
      totalAmount: String(unitPrice),
      paidAmount: "0",
      notes,
    })
    .returning();

  await logAudit(s, { action: "create", entity: "treatment_plan", entityId: created.id, after: created });
  revalidatePath("/treatment-plans");
  return { ok: true, data: created };
}

export async function addTreatmentPlanStage(planId: string, formData: FormData) {
  const session = await requirePerm("treatment_plans:write");
  const procedure = str(formData, "procedure");
  const tooth = opt(formData, "tooth");
  const rawUnitPrice = str(formData, "unitPrice");
  const unitPrice = Number(rawUnitPrice);
  const notes = opt(formData, "notes") || undefined;

  if (!procedure) return { ok: false, error: "Enter a procedure for the new stage." };
  if (!rawUnitPrice || !Number.isFinite(unitPrice) || unitPrice < 0) {
    return { ok: false, error: "Enter a valid, non-negative stage fee." };
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(treatmentPlans)
      .where(eq(treatmentPlans.id, planId))
      .for("update")
      .limit(1);
    if (!plan) return null;

    const [approval] = await tx
      .select({ id: treatmentPlanApprovals.id })
      .from(treatmentPlanApprovals)
      .where(eq(treatmentPlanApprovals.planId, plan.id))
      .limit(1);
    if (approval || plan.approvedDate || plan.status === "approved") {
      return { error: "This plan has patient approval evidence and its stages cannot be changed." };
    }
    if (Number(plan.paidAmount) > 0) {
      return { error: "This plan has recorded payments and its stages cannot be changed." };
    }

    const currentItems = (plan.items as PlanItem[]) || [];
    const stage: PlanItem = {
      tooth: tooth || undefined,
      procedure,
      quantity: 1,
      unitPrice,
      status: "pending",
      notes,
    };
    const currentTotalCents = Math.round((Number(plan.totalAmount) || 0) * 100);
    const addedCents = Math.round(unitPrice * 100);
    const [updated] = await tx
      .update(treatmentPlans)
      .set({
        items: [...currentItems, stage],
        totalAmount: ((currentTotalCents + addedCents) / 100).toFixed(2),
        status: "presented",
        approvedDate: null,
        updatedAt: new Date(),
      })
      .where(eq(treatmentPlans.id, plan.id))
      .returning();

    return { before: plan, updated, stage };
  });

  if (!result) return { ok: false, error: "Treatment plan not found. Refresh and try again." };
  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "stage_added",
    entity: "treatment_plan",
    entityId: result.updated.id,
    before: { itemCount: (result.before.items as PlanItem[]).length, totalAmount: result.before.totalAmount },
    after: {
      stage: result.stage,
      itemCount: (result.updated.items as PlanItem[]).length,
      totalAmount: result.updated.totalAmount,
      status: result.updated.status,
    },
  });

  revalidatePath("/treatment-plans");
  return { ok: true, data: result.updated };
}

export async function updateTreatmentPlanStage(
  planId: string,
  itemIdx: number,
  formData: FormData,
) {
  const session = await requirePerm("treatment_plans:write");
  const procedure = str(formData, "procedure");
  const tooth = opt(formData, "tooth");
  const rawUnitPrice = str(formData, "unitPrice");
  const unitPrice = Number(rawUnitPrice);
  const notes = opt(formData, "notes") || undefined;

  if (!Number.isInteger(itemIdx) || itemIdx < 0) {
    return { ok: false, error: "Select a valid treatment stage." };
  }
  if (!procedure) return { ok: false, error: "Enter a procedure for this stage." };
  if (!rawUnitPrice || !Number.isFinite(unitPrice) || unitPrice < 0) {
    return { ok: false, error: "Enter a valid, non-negative stage fee." };
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(treatmentPlans)
      .where(eq(treatmentPlans.id, planId))
      .for("update")
      .limit(1);
    if (!plan) return { error: "Treatment plan not found. Refresh and try again." };

    const [approval] = await tx
      .select({ id: treatmentPlanApprovals.id })
      .from(treatmentPlanApprovals)
      .where(eq(treatmentPlanApprovals.planId, plan.id))
      .limit(1);
    if (approval || plan.approvedDate || plan.status === "approved") {
      return { error: "This plan has patient approval evidence and its stages cannot be changed." };
    }
    if (Number(plan.paidAmount) > 0) {
      return { error: "This plan has recorded payments and its stages cannot be changed." };
    }

    const currentItems = (Array.isArray(plan.items) ? plan.items : []) as PlanItem[];
    const currentStage = currentItems[itemIdx];
    if (!currentStage) return { error: "Treatment stage not found. Refresh and try again." };

    const updatedStage: PlanItem = {
      ...currentStage,
      tooth: tooth || undefined,
      procedure,
      unitPrice,
      notes,
    };
    const updatedItems = currentItems.map((item, index) => index === itemIdx ? updatedStage : item);
    const totalCents = getPlanItemsTotalCents(updatedItems);
    if (totalCents === null) {
      return { error: "This plan contains invalid stage amounts and cannot be recalculated." };
    }

    const [updated] = await tx
      .update(treatmentPlans)
      .set({
        items: updatedItems,
        totalAmount: (totalCents / 100).toFixed(2),
        updatedAt: new Date(),
      })
      .where(eq(treatmentPlans.id, plan.id))
      .returning();

    return { before: plan, beforeStage: currentStage, updated, updatedStage };
  });

  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "stage_updated",
    entity: "treatment_plan",
    entityId: result.updated.id,
    before: { itemIndex: itemIdx, stage: result.beforeStage, totalAmount: result.before.totalAmount },
    after: { itemIndex: itemIdx, stage: result.updatedStage, totalAmount: result.updated.totalAmount },
  });

  revalidatePath("/treatment-plans");
  return { ok: true, data: result.updated };
}

export async function deleteTreatmentPlanStage(planId: string, itemIdx: number) {
  const session = await requirePerm("treatment_plans:write");
  if (!Number.isInteger(itemIdx) || itemIdx < 0) {
    return { ok: false, error: "Select a valid treatment stage." };
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(treatmentPlans)
      .where(eq(treatmentPlans.id, planId))
      .for("update")
      .limit(1);
    if (!plan) return { error: "Treatment plan not found. Refresh and try again." };

    const [approval] = await tx
      .select({ id: treatmentPlanApprovals.id })
      .from(treatmentPlanApprovals)
      .where(eq(treatmentPlanApprovals.planId, plan.id))
      .limit(1);
    if (approval || plan.approvedDate || plan.status === "approved") {
      return { error: "This plan has patient approval evidence and its stages cannot be changed." };
    }
    if (Number(plan.paidAmount) > 0) {
      return { error: "This plan has recorded payments and its stages cannot be changed." };
    }

    const currentItems = (Array.isArray(plan.items) ? plan.items : []) as PlanItem[];
    const removedStage = currentItems[itemIdx];
    if (!removedStage) return { error: "Treatment stage not found. Refresh and try again." };
    if (currentItems.length === 1) {
      return { error: "A treatment plan must keep at least one stage. Delete the plan instead." };
    }

    const updatedItems = currentItems.filter((_, index) => index !== itemIdx);
    const totalCents = getPlanItemsTotalCents(updatedItems);
    if (totalCents === null) {
      return { error: "This plan contains invalid stage amounts and cannot be recalculated." };
    }

    const [updated] = await tx
      .update(treatmentPlans)
      .set({
        items: updatedItems,
        totalAmount: (totalCents / 100).toFixed(2),
        updatedAt: new Date(),
      })
      .where(eq(treatmentPlans.id, plan.id))
      .returning();

    return { before: plan, removedStage, updated };
  });

  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "stage_deleted",
    entity: "treatment_plan",
    entityId: result.updated.id,
    before: { itemIndex: itemIdx, stage: result.removedStage, totalAmount: result.before.totalAmount },
    after: { itemCount: (result.updated.items as PlanItem[]).length, totalAmount: result.updated.totalAmount },
  });

  revalidatePath("/treatment-plans");
  return { ok: true, data: result.updated };
}

export async function deleteTreatmentPlan(planId: string) {
  const session = await requirePerm("treatment_plans:write");
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(treatmentPlans)
      .where(eq(treatmentPlans.id, planId))
      .for("update")
      .limit(1);
    if (!plan) return { error: "Treatment plan not found. Refresh and try again." };

    const [approval] = await tx
      .select({ id: treatmentPlanApprovals.id })
      .from(treatmentPlanApprovals)
      .where(eq(treatmentPlanApprovals.planId, plan.id))
      .limit(1);
    if (approval) {
      return { error: "This plan has patient approval evidence and cannot be permanently deleted." };
    }
    if (Number(plan.paidAmount) > 0) {
      return { error: "This plan has recorded payments and cannot be permanently deleted." };
    }

    const [deleted] = await tx
      .delete(treatmentPlans)
      .where(eq(treatmentPlans.id, plan.id))
      .returning();
    return { deleted };
  });

  if ("error" in result) return { ok: false, error: result.error };
  if (!result.deleted) return { ok: false, error: "Treatment plan could not be deleted." };

  await logAudit(session, {
    action: "delete",
    entity: "treatment_plan",
    entityId: result.deleted.id,
    before: result.deleted,
  });
  revalidatePath("/treatment-plans");
  return { ok: true, data: { id: result.deleted.id } };
}

export async function togglePlanItemStatus(planId: string, itemIdx: number) {
  const s = await requirePerm("treatment_plans:write");
  const db = getDb();
  const [plan] = await db.select().from(treatmentPlans).where(eq(treatmentPlans.id, planId)).limit(1);
  if (!plan) return { ok: false, error: "Plan not found" };

  const currentItems = (plan.items as PlanItem[]) || [];
  if (!currentItems[itemIdx]) return { ok: false, error: "Item not found" };

  const curr = currentItems[itemIdx].status;
  const next = curr === "pending" ? "in-progress" : curr === "in-progress" ? "completed" : "pending";
  currentItems[itemIdx] = { ...currentItems[itemIdx], status: next };

  const [updated] = await db
    .update(treatmentPlans)
    .set({ items: currentItems, updatedAt: new Date() })
    .where(eq(treatmentPlans.id, planId))
    .returning();

  await logAudit(s, {
    action: `item_status:${next}`,
    entity: "treatment_plan",
    entityId: planId,
    before: { itemIndex: itemIdx, status: curr },
    after: { itemIndex: itemIdx, status: next },
  });

  revalidatePath("/treatment-plans");
  return { ok: true, data: updated };
}

export async function recordPlanPayment(planId: string, amount: number) {
  const s = await requirePerm("treatment_plans:write");
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Enter a valid payment amount." };

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [plan] = await tx.select().from(treatmentPlans)
      .where(eq(treatmentPlans.id, planId)).for("update").limit(1);
    if (!plan) return null;

    const total = parseFloat(plan.totalAmount) || 0;
    const paid = parseFloat(plan.paidAmount) || 0;
    const newPaid = Math.min(total, paid + amount);
    const newStatus = newPaid >= total ? "completed" : "in-progress";
    const [updated] = await tx
      .update(treatmentPlans)
      .set({
        paidAmount: String(newPaid),
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(treatmentPlans.id, planId))
      .returning();

    return { plan, updated, paid, newPaid };
  });
  if (!result) return { ok: false, error: "Plan not found." };

  await logAudit(s, {
    action: "payment",
    entity: "treatment_plan",
    entityId: planId,
    before: { paidAmount: result.paid, status: result.plan.status },
    after: { payment: amount, newPaidAmount: result.newPaid, status: result.updated.status },
  });

  revalidatePath("/treatment-plans");
  return { ok: true, data: result.updated };
}
