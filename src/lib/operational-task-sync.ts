import {
  and,
  eq,
  gt,
  inArray,
  isNotNull,
  lte,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import {
  getDb,
  insuranceClaims,
  insuranceReimbursements,
  inventoryItems,
  invoices,
  labOrders,
  tasks,
} from "@/db";
import { addDays, CURRENCY, fmtDate, todayISO } from "@/lib/format";

type GeneratedTask = {
  sourceKey: string;
  title: string;
  description: string;
  type: "Invoice" | "Inventory" | "Lab";
  priority: "high" | "medium";
  patientId: string | null;
  dueDate: string;
};

const AUTOMATED_TASK_PREFIXES = ["auto:invoice:", "auto:inventory:", "auto:lab:"];

function normalizeReference(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function formatTaskMoney(value: string | number) {
  return `${CURRENCY} ${new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))}`;
}

export async function syncOperationalTasks() {
  const today = todayISO();
  const invoiceReminderCutoff = addDays(today, 7);
  const db = getDb();

  const changed = await db.transaction(async (tx) => {
    let didChange = false;
    const invoiceRows = await tx
      .select({
        id: invoices.id,
        invoiceNo: invoices.invoiceNo,
        patientId: invoices.patientId,
        patientName: invoices.patientName,
        status: invoices.status,
        dueDate: invoices.dueDate,
        balance: invoices.balance,
        insurance: invoices.insurance,
        insuranceClaim: invoices.insuranceClaim,
      })
      .from(invoices)
      .where(and(
        gt(invoices.balance, "0"),
        inArray(invoices.status, ["issued", "partial", "overdue"]),
        or(
          lte(invoices.dueDate, invoiceReminderCutoff),
          eq(invoices.status, "overdue"),
        ),
      ));
    const claimRows = await tx.select({
      id: insuranceClaims.id,
      invoiceId: insuranceClaims.invoiceId,
      claimNo: insuranceClaims.claimNo,
      insurance: insuranceClaims.insurance,
      amount: insuranceClaims.amount,
      approvedAmount: insuranceClaims.approvedAmount,
      status: insuranceClaims.status,
      rejectionReason: insuranceClaims.rejectionReason,
    }).from(insuranceClaims);
    const reimbursementRows = await tx.select({
      claimId: insuranceReimbursements.claimId,
      amount: insuranceReimbursements.amount,
    }).from(insuranceReimbursements);
    const stockRows = await tx.select({
      id: inventoryItems.id,
      sku: inventoryItems.sku,
      name: inventoryItems.name,
      quantity: inventoryItems.quantity,
      minQuantity: inventoryItems.minQuantity,
      unit: inventoryItems.unit,
      supplier: inventoryItems.supplier,
    }).from(inventoryItems)
      .where(sql`${inventoryItems.quantity} <= ${inventoryItems.minQuantity}`);
    const labRows = await tx.select({
      id: labOrders.id,
      orderNo: labOrders.orderNo,
      patientId: labOrders.patientId,
      patientName: labOrders.patientName,
      labName: labOrders.labName,
      workType: labOrders.workType,
      expectedDate: labOrders.expectedDate,
      status: labOrders.status,
    }).from(labOrders)
      .where(and(
        lte(labOrders.expectedDate, today),
        notInArray(labOrders.status, ["received", "delivered", "rejected", "cancelled"]),
      ));

    const reimbursedByClaim = new Map<string, number>();
    for (const reimbursement of reimbursementRows) {
      reimbursedByClaim.set(
        reimbursement.claimId,
        (reimbursedByClaim.get(reimbursement.claimId) ?? 0) + Number(reimbursement.amount),
      );
    }

    const generatedTasks: GeneratedTask[] = invoiceRows
      .filter((invoice) => Number(invoice.balance) > 0)
      .map((invoice) => {
        const invoiceId = normalizeReference(invoice.id);
        const invoiceNo = normalizeReference(invoice.invoiceNo);
        const claimReference = normalizeReference(invoice.insuranceClaim);
        const linkedClaims = claimRows.filter((claim) =>
          [invoiceId, invoiceNo].includes(normalizeReference(claim.invoiceId)) ||
          Boolean(claimReference) && (
            claimReference === normalizeReference(claim.id) ||
            claimReference === normalizeReference(claim.claimNo)
          ),
        );
        const claimDetails = linkedClaims.map((claim) => {
          const claimLabel = `Linked insurance claim ${claim.claimNo} (${claim.insurance})`;
          if (claim.status === "rejected") {
            return `${claimLabel} was rejected${claim.rejectionReason ? `: ${claim.rejectionReason}` : "."}`;
          }
          if (claim.status === "approved" || claim.status === "partial" || claim.status === "paid") {
            const approved = Number(claim.approvedAmount ?? claim.amount);
            const remaining = Math.max(0, approved - (reimbursedByClaim.get(claim.id) ?? 0));
            return remaining > 0
              ? `${claimLabel} is ${claim.status}; ${formatTaskMoney(remaining)} of approved reimbursement remains unrecorded.`
              : `${claimLabel} is ${claim.status} and fully reimbursed.`;
          }
          return `${claimLabel} is ${claim.status}; submitted amount ${formatTaskMoney(claim.amount)}.`;
        });
        if (claimDetails.length === 0 && invoice.insuranceClaim) {
          claimDetails.push(`Invoice claim reference ${invoice.insuranceClaim} has no matching claim record.`);
        } else if (claimDetails.length === 0 && invoice.insurance) {
          claimDetails.push(`Insurance provider: ${invoice.insurance}.`);
        }

        const isOverdue = invoice.status === "overdue" || invoice.dueDate <= today;
        const hasRejectedClaim = linkedClaims.some((claim) => claim.status === "rejected");
        return {
          sourceKey: `auto:invoice:${invoice.id}`,
          title: `${isOverdue ? "Overdue invoice follow-up" : "Invoice payment due soon"}: ${invoice.invoiceNo}`,
          description: [
            `${invoice.patientName} has ${formatTaskMoney(invoice.balance)} outstanding on invoice ${invoice.invoiceNo}, due ${fmtDate(invoice.dueDate)}.`,
            ...claimDetails,
          ].join(" "),
          type: "Invoice",
          priority: isOverdue || hasRejectedClaim ? "high" : "medium",
          patientId: invoice.patientId,
          dueDate: invoice.dueDate,
        };
      });

    generatedTasks.push(...stockRows.map((item): GeneratedTask => ({
      sourceKey: `auto:inventory:${item.id}`,
      title: `${item.quantity === 0 ? "Urgent restock" : "Restock"}: ${item.name}`,
      description: `${item.sku} has ${item.quantity} ${item.unit} on hand; its minimum safety level is ${item.minQuantity}.` +
        (item.supplier ? ` Supplier: ${item.supplier}.` : ""),
      type: "Inventory",
      priority: item.quantity === 0 ? "high" : "medium",
      patientId: null,
      dueDate: today,
    })));

    generatedTasks.push(...labRows.map((order): GeneratedTask => {
      const isOverdue = order.expectedDate < today;
      return {
        sourceKey: `auto:lab:${order.id}`,
        title: `${isOverdue ? "Overdue lab delivery" : "Lab delivery due today"}: ${order.orderNo}`,
        description: `${order.workType} for ${order.patientName} from ${order.labName} was expected ${fmtDate(order.expectedDate)} and is still ${order.status}. Update the lab order when it arrives.`,
        type: "Lab",
        priority: isOverdue ? "high" : "medium",
        patientId: order.patientId,
        dueDate: order.expectedDate,
      };
    }));

    const activeSourceKeys = new Set(generatedTasks.map((task) => task.sourceKey));
    for (const generated of generatedTasks) {
      const [existing] = await tx.select({
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        type: tasks.type,
        priority: tasks.priority,
        dueDate: tasks.dueDate,
        patientId: tasks.patientId,
      }).from(tasks)
        .where(eq(tasks.sourceKey, generated.sourceKey))
        .for("update")
        .limit(1);

      if (!existing) {
        const [created] = await tx.insert(tasks).values({
          ...generated,
          createdBy: "Automation",
        }).onConflictDoNothing().returning({ id: tasks.id });
        if (created) didChange = true;
        continue;
      }

      if (
        existing.title !== generated.title ||
        existing.description !== generated.description ||
        existing.type !== generated.type ||
        existing.priority !== generated.priority ||
        existing.dueDate !== generated.dueDate ||
        existing.patientId !== generated.patientId
      ) {
        await tx.update(tasks).set({
          title: generated.title,
          description: generated.description,
          type: generated.type,
          priority: generated.priority,
          dueDate: generated.dueDate,
          patientId: generated.patientId,
          updatedAt: new Date(),
        }).where(eq(tasks.id, existing.id));
        didChange = true;
      }
    }

    const existingAutomatedTasks = await tx.select({
      id: tasks.id,
      sourceKey: tasks.sourceKey,
    }).from(tasks)
      .where(isNotNull(tasks.sourceKey));
    for (const task of existingAutomatedTasks) {
      const sourceKey = task.sourceKey;
      if (
        sourceKey &&
        AUTOMATED_TASK_PREFIXES.some((prefix) => sourceKey.startsWith(prefix)) &&
        !activeSourceKeys.has(sourceKey)
      ) {
        await tx.update(tasks).set({
          status: "done",
          sourceKey: null,
          updatedAt: new Date(),
        }).where(eq(tasks.id, task.id));
        didChange = true;
      }
    }

    return didChange;
  });
  return changed;
}
