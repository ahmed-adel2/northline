"use server";

import { revalidatePath } from "next/cache";
import { getDb, expenses } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { isDate, opt, str } from "@/lib/form";
import { todayISO } from "@/lib/format";

export async function createExpense(formData: FormData) {
  const session = await requirePerm("expenses:write");
  const category = str(formData, "category");
  const description = str(formData, "description");
  const amountText = str(formData, "amount");
  const expenseDate = str(formData, "expenseDate");
  const amount = Number(amountText);
  const supplier = opt(formData, "supplier");
  const paymentMethod = opt(formData, "paymentMethod");
  const reference = opt(formData, "reference");
  const notes = opt(formData, "notes");

  if (!category || category.length > 80 || !description || description.length > 180) {
    return { ok: false, error: "Enter a category and description within the allowed lengths." };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(amountText) || !Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    return { ok: false, error: "Enter a valid expense amount greater than zero, with no more than two decimal places." };
  }
  if (!isDate(expenseDate) || expenseDate > todayISO()) {
    return { ok: false, error: "Enter a valid expense date that is not in the future." };
  }
  if ((supplier && supplier.length > 120) || (paymentMethod && paymentMethod.length > 40) ||
      (reference && reference.length > 100) || (notes && notes.length > 500)) {
    return { ok: false, error: "Supplier, payment method, reference or notes exceed the allowed length." };
  }

  const [created] = await getDb().insert(expenses).values({
    category,
    description,
    amount: amount.toFixed(2),
    expenseDate,
    supplier,
    paymentMethod,
    reference,
    notes,
    recordedBy: session.staffId,
  }).returning();

  await logAudit(session, {
    action: "create",
    entity: "expense",
    entityId: created.id,
    after: created,
  });
  revalidatePath("/expenses");
  revalidatePath("/analytics");
  return { ok: true, data: created };
}
