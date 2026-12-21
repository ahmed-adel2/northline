"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, labOrders, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { isDate, str, opt } from "@/lib/form";
import { generateRefCode, todayISO } from "@/lib/format";

const LAB_STATUSES = ["sent", "in-production", "shipped", "received", "delivered", "rejected"] as const;

export async function createLabOrder(formData: FormData) {
  const s = await requirePerm("labs:write");
  const patientId = str(formData, "patientId");
  const doctorId = opt(formData, "doctorId");
  const labName = str(formData, "labName");
  const workType = str(formData, "workType");
  const tooth = opt(formData, "tooth");
  const expectedDate = str(formData, "expectedDate");
  const cost = Number(str(formData, "cost") || "0");
  const notes = opt(formData, "notes");

  if (!labName || labName.length > 120) return { ok: false, error: "Enter a valid lab name." };
  if (!workType || workType.length > 120) return { ok: false, error: "Enter the type of lab work." };
  if (!isDate(expectedDate)) return { ok: false, error: "Choose a valid expected delivery date." };
  if (!Number.isFinite(cost) || cost < 0 || cost > 100000000) return { ok: false, error: "Enter a valid non-negative lab cost." };

  const db = getDb();
  let patientName = "Patient";
  if (patientId) {
    const [p] = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
    if (p) patientName = p.fullName;
  }

  const orderNo = generateRefCode("LAB");
  const sentDate = todayISO();

  const [created] = await db
    .insert(labOrders)
    .values({
      orderNo,
      patientId: patientId || null,
      patientName,
      doctorId: doctorId || null,
      labName,
      workType,
      tooth,
      sentDate,
      expectedDate,
      status: "sent",
      cost: String(cost),
      notes,
    })
    .returning();

  await logAudit(s, { action: "create", entity: "lab_order", entityId: created.id, after: created });
  revalidatePath("/labs");
  return { ok: true, data: created };
}

export async function updateLabStatus(orderId: string, nextStatus: string) {
  const s = await requirePerm("labs:write");
  if (!LAB_STATUSES.includes(nextStatus as (typeof LAB_STATUSES)[number])) {
    return { ok: false, error: "Invalid lab order status" };
  }

  const db = getDb();

  const [order] = await db.select().from(labOrders).where(eq(labOrders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found" };

  const isBeforeReceipt = ["sent", "in-production", "shipped"].includes(nextStatus);
  const receivedDate = nextStatus === "received"
    ? todayISO()
    : isBeforeReceipt
      ? null
      : order.receivedDate;

  const [updated] = await db
    .update(labOrders)
    .set({
      status: nextStatus,
      receivedDate,
      updatedAt: new Date(),
    })
    .where(eq(labOrders.id, orderId))
    .returning();

  await logAudit(s, {
    action: `status:${nextStatus}`,
    entity: "lab_order",
    entityId: orderId,
    before: { status: order.status, receivedDate: order.receivedDate },
    after: { status: nextStatus, receivedDate },
  });

  revalidatePath("/labs");
  return { ok: true, data: updated };
}
