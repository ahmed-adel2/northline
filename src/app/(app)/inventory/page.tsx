import { desc, eq } from "drizzle-orm";
import { can, getSession } from "@/lib/auth";
import { getDb, inventoryItems, inventoryMovements } from "@/db";
import { InventoryClient } from "./inventory-client";
import { InventoryMovementLog } from "./inventory-movement-log";

export const metadata = { title: "Dental Inventory — Northline Dental Clinic" };

export default async function InventoryPage() {
  const session = await getSession();
  const canWrite = can(session.role, "inventory:write");
  const db = getDb();
  const [itemsRows, movementRows] = await Promise.all([
    db.select().from(inventoryItems).orderBy(desc(inventoryItems.createdAt)),
    db.select({
      id: inventoryMovements.id,
      itemName: inventoryItems.name,
      unit: inventoryItems.unit,
      movementType: inventoryMovements.movementType,
      quantityDelta: inventoryMovements.quantityDelta,
      occurredAt: inventoryMovements.occurredAt,
      lotNumber: inventoryMovements.lotNumber,
      expiryDate: inventoryMovements.expiryDate,
      unitCost: inventoryMovements.unitCost,
      procedure: inventoryMovements.procedure,
      notes: inventoryMovements.notes,
    })
      .from(inventoryMovements)
      .innerJoin(inventoryItems, eq(inventoryMovements.itemId, inventoryItems.id))
      .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id)),
  ]);

  return (
    <>
      <InventoryClient initialItems={itemsRows} canWrite={canWrite} />
      <InventoryMovementLog
        items={itemsRows}
        canWrite={canWrite}
        movements={movementRows.map((movement) => ({
          ...movement,
          occurredAtIso: movement.occurredAt.toISOString(),
        }))}
      />
    </>
  );
}
