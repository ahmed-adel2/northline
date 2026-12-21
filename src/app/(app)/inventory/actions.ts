"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, inventoryItems, inventoryMovements } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { isDate, opt, str } from "@/lib/form";
import { generateRefCode, todayISO } from "@/lib/format";

type TrackedMovementType = "received" | "adjustment" | "consumption" | "expired";

function isTrackedMovementType(value: string): value is TrackedMovementType {
  return value === "received" || value === "adjustment" || value === "consumption" || value === "expired";
}

export async function addInventoryItem(formData: FormData) {
  const s = await requirePerm("inventory:write");
  const name = str(formData, "name");
  const category = str(formData, "category");
  const unit = str(formData, "unit");
  const quantity = Number(str(formData, "quantity"));
  const minQuantity = Number(str(formData, "minQuantity"));
  const unitCost = Number(str(formData, "unitCost"));
  const supplier = opt(formData, "supplier");

  if (!name || name.length > 120 || !category || category.length > 80 || !unit || unit.length > 40) {
    return { ok: false, error: "Enter an item name, category and unit within the allowed lengths." };
  }
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1000000) {
    return { ok: false, error: "Opening quantity must be a whole number between zero and 1,000,000." };
  }
  if (!Number.isInteger(minQuantity) || minQuantity < 0 || minQuantity > 1000000) {
    return { ok: false, error: "Minimum quantity must be a whole number between zero and 1,000,000." };
  }
  if (!Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1000000000) {
    return { ok: false, error: "Enter a valid unit cost of zero or more." };
  }
  if (supplier && supplier.length > 120) return { ok: false, error: "Supplier must be 120 characters or fewer." };

  const sku = generateRefCode("INV-I");
  const status = quantity === 0 ? "out-of-stock" : quantity <= minQuantity ? "low" : "in-stock";
  const lastRestocked = todayISO();

  const db = getDb();
  const created = await db.transaction(async (tx) => {
    const [item] = await tx.insert(inventoryItems).values({
      sku,
      name,
      category,
      unit,
      quantity,
      minQuantity,
      unitCost: unitCost.toFixed(2),
      supplier,
      lastRestocked: quantity > 0 ? lastRestocked : null,
      status,
      linkedProcedures: ["Clinical Procedure"],
    }).returning();
    if (quantity > 0) {
      await tx.insert(inventoryMovements).values({
        itemId: item.id,
        movementType: "opening",
        quantityDelta: quantity,
        unitCost: unitCost.toFixed(2),
        notes: "Opening balance at item creation",
        actorId: s.staffId,
      });
    }
    return item;
  });

  await logAudit(s, { action: "create", entity: "inventory_item", entityId: created.id, after: created });
  revalidatePath("/inventory");
  return { ok: true, data: created };
}

export async function updateInventoryItem(formData: FormData) {
  const session = await requirePerm("inventory:write");
  const id = str(formData, "id");
  const name = str(formData, "name");
  const category = str(formData, "category");
  const quantityChangeText = str(formData, "quantityChange");
  const minQuantityText = str(formData, "minQuantity");
  const unitCostText = str(formData, "unitCost");
  const quantityChange = Number(quantityChangeText);
  const minQuantity = Number(minQuantityText);
  const unitCost = Number(unitCostText);
  const supplier = opt(formData, "supplier");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "Select a valid inventory item." };
  }
  if (!name || name.length > 120 || !category || category.length > 80) {
    return { ok: false, error: "Enter an item name and category within the allowed lengths." };
  }
  if (!quantityChangeText || !Number.isInteger(quantityChange) || Math.abs(quantityChange) > 1000000) {
    return { ok: false, error: "Stock change must be a whole number between -1,000,000 and 1,000,000." };
  }
  if (!minQuantityText || !Number.isInteger(minQuantity) || minQuantity < 0 || minQuantity > 1000000) {
    return { ok: false, error: "Minimum quantity must be a whole number between zero and 1,000,000." };
  }
  if (!unitCostText || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1000000000) {
    return { ok: false, error: "Enter a valid unit cost of zero or more." };
  }
  if (supplier && supplier.length > 120) {
    return { ok: false, error: "Supplier must be 120 characters or fewer." };
  }

  const result = await getDb().transaction(async (tx) => {
    const [item] = await tx.select().from(inventoryItems)
      .where(eq(inventoryItems.id, id)).for("update").limit(1);
    if (!item) return { error: "Inventory item not found. Refresh and try again." };

    const nextQuantity = item.quantity + quantityChange;
    if (nextQuantity < 0) {
      return { error: "This adjustment would make stock negative. Enter a smaller decrease." };
    }
    if (nextQuantity > 1000000) {
      return { error: "Stock quantity cannot exceed 1,000,000." };
    }

    if (quantityChange !== 0) {
      await tx.insert(inventoryMovements).values({
        itemId: item.id,
        movementType: "adjustment",
        quantityDelta: quantityChange,
        unitCost: unitCost.toFixed(2),
        notes: "Stock adjusted while editing inventory item",
        actorId: session.staffId,
      });
    }

    const status = nextQuantity === 0
      ? "out-of-stock"
      : nextQuantity <= minQuantity
        ? "low"
        : "in-stock";
    const [updated] = await tx.update(inventoryItems).set({
      name,
      category,
      quantity: nextQuantity,
      minQuantity,
      unitCost: unitCost.toFixed(2),
      supplier,
      status,
      updatedAt: new Date(),
    }).where(eq(inventoryItems.id, item.id)).returning();

    return { before: item, updated, quantityChange };
  });
  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "update",
    entity: "inventory_item",
    entityId: result.updated.id,
    before: result.before,
    after: { item: result.updated, quantityChange: result.quantityChange },
  });
  revalidatePath("/inventory");
  return { ok: true, data: result.updated };
}

export async function deleteInventoryItem(id: string) {
  const session = await requirePerm("inventory:write");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "Select a valid inventory item." };
  }

  const result = await getDb().transaction(async (tx) => {
    const [item] = await tx.select().from(inventoryItems)
      .where(eq(inventoryItems.id, id)).for("update").limit(1);
    if (!item) return { error: "Inventory item not found. Refresh and try again." };

    const [movement] = await tx.select({ id: inventoryMovements.id }).from(inventoryMovements)
      .where(eq(inventoryMovements.itemId, item.id)).limit(1);
    if (movement) {
      return { error: "This item has stock movement history and cannot be deleted without removing its audit trail." };
    }

    const [deleted] = await tx.delete(inventoryItems)
      .where(eq(inventoryItems.id, item.id)).returning();
    return { deleted };
  });
  if ("error" in result) return { ok: false, error: result.error };
  if (!result.deleted) return { ok: false, error: "Inventory item could not be deleted." };

  await logAudit(session, {
    action: "delete",
    entity: "inventory_item",
    entityId: result.deleted.id,
    before: result.deleted,
  });
  revalidatePath("/inventory");
  return { ok: true, data: { id: result.deleted.id } };
}

export async function recordInventoryMovement(formData: FormData) {
  const session = await requirePerm("inventory:write");
  const itemId = str(formData, "itemId");
  const movementTypeValue = str(formData, "movementType");
  const quantity = Number(str(formData, "quantity"));
  const occurredDate = str(formData, "occurredDate");
  const lotNumber = opt(formData, "lotNumber");
  const expiryDate = opt(formData, "expiryDate");
  const unitCostText = opt(formData, "unitCost");
  const unitCost = unitCostText === null ? null : Number(unitCostText);
  const procedure = opt(formData, "procedure");
  const notes = opt(formData, "notes");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) {
    return { ok: false, error: "Select a valid inventory item." };
  }
  if (!isTrackedMovementType(movementTypeValue)) {
    return { ok: false, error: "Select a valid stock movement type." };
  }
  const movementType = movementTypeValue;
  if (!Number.isInteger(quantity) || quantity === 0 || Math.abs(quantity) > 1000000) {
    return { ok: false, error: "Enter a non-zero whole-number quantity up to 1,000,000." };
  }
  if ((movementType === "received" || movementType === "consumption" || movementType === "expired") && quantity < 0) {
    return { ok: false, error: "Enter a positive quantity; the selected movement determines its direction." };
  }
  if (!isDate(occurredDate)) return { ok: false, error: "Enter a valid movement date." };
  if (expiryDate && !isDate(expiryDate)) return { ok: false, error: "Enter a valid expiry date." };
  if (movementType === "expired" && !expiryDate) return { ok: false, error: "Enter the expiry date for expired stock." };
  if (unitCost !== null && (!Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1000000000)) {
    return { ok: false, error: "Enter a valid unit cost of zero or more." };
  }
  if ((lotNumber && lotNumber.length > 100) || (procedure && procedure.length > 120) || (notes && notes.length > 500)) {
    return { ok: false, error: "Lot, procedure or notes exceed the allowed length." };
  }

  const quantityDelta = movementType === "received"
    ? quantity
    : movementType === "adjustment"
      ? quantity
      : -quantity;
  const result = await getDb().transaction(async (tx) => {
    const [item] = await tx.select().from(inventoryItems)
      .where(eq(inventoryItems.id, itemId)).for("update").limit(1);
    if (!item) return { error: "Inventory item not found." };
    const nextQuantity = item.quantity + quantityDelta;
    if (nextQuantity < 0) return { error: "This movement would make stock negative. Review the quantity and current stock." };

    const [movement] = await tx.insert(inventoryMovements).values({
      itemId,
      movementType,
      quantityDelta,
      occurredAt: new Date(`${occurredDate}T12:00:00.000Z`),
      lotNumber,
      expiryDate,
      unitCost: unitCost === null ? null : unitCost.toFixed(2),
      procedure,
      notes,
      actorId: session.staffId,
    }).returning();
    const status = nextQuantity === 0 ? "out-of-stock" : nextQuantity <= item.minQuantity ? "low" : "in-stock";
    const [updated] = await tx.update(inventoryItems).set({
      quantity: nextQuantity,
      status,
      ...(movementType === "received" ? {
        lastRestocked: occurredDate,
        ...(unitCost === null ? {} : { unitCost: unitCost.toFixed(2) }),
      } : {}),
      updatedAt: new Date(),
    }).where(eq(inventoryItems.id, itemId)).returning();
    return { item, updated, movement };
  });
  if ("error" in result) return { ok: false, error: result.error };

  await logAudit(session, {
    action: "record_movement",
    entity: "inventory_item",
    entityId: itemId,
    before: { quantity: result.item.quantity, status: result.item.status },
    after: { movement: result.movement, quantity: result.updated.quantity, status: result.updated.status },
  });
  revalidatePath("/inventory");
  return { ok: true, data: result.updated };
}

