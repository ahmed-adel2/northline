"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InventoryItem } from "@/db";
import { recordInventoryMovement } from "./actions";

type MovementRow = {
  id: string;
  itemName: string;
  unit: string;
  movementType: string;
  quantityDelta: number;
  occurredAtIso: string;
  lotNumber: string | null;
  expiryDate: string | null;
  unitCost: string | null;
  procedure: string | null;
  notes: string | null;
};

const MOVEMENT_LABELS: Record<string, string> = {
  opening: "Opening balance",
  received: "Received",
  adjustment: "Adjustment",
  consumption: "Consumption",
  expired: "Expired",
};

export function InventoryMovementLog({
  items,
  movements,
}: {
  items: InventoryItem[];
  movements: MovementRow[];
}) {
  const router = useRouter();
  const [movementType, setMovementType] = useState("received");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const hasItems = items.length > 0;

  const movementCount = movements.length;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await recordInventoryMovement(new FormData(form));
      if (!result.ok) {
        setError(result.error ?? "The stock movement could not be recorded.");
        return;
      }
      form.reset();
      setMovementType("received");
      setSuccess("Stock movement recorded and on-hand quantity updated.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The stock movement could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card inventory-movement-card">
      <div className="card-header">
        <div>
          <h2>Stock movements</h2>
          <p className="page-header-sub">Receive, adjust, consume or write off expired stock. Current item balances are preserved as opening entries.</p>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="modal-body">
        <div className="modal-grid-2">
          <div className="modal-field">
            <label htmlFor="movement-item">Inventory item</label>
            <select id="movement-item" name="itemId" className="modal-select" required disabled={!hasItems}>
              {items.map((item) => <option key={item.id} value={item.id}>{item.name} · current {item.quantity} {item.unit}</option>)}
            </select>
          </div>
          <div className="modal-field">
            <label htmlFor="movement-type">Movement type</label>
            <select id="movement-type" name="movementType" className="modal-select" value={movementType} onChange={(event) => setMovementType(event.target.value)} required>
              <option value="received">Shipment received</option>
              <option value="adjustment">Stock adjustment (signed quantity)</option>
              <option value="consumption">Procedure consumption</option>
              <option value="expired">Expired stock write-off</option>
            </select>
          </div>
          <div className="modal-field">
            <label htmlFor="movement-quantity">{movementType === "adjustment" ? "Quantity change (+ or −)" : "Quantity"}</label>
            <input id="movement-quantity" name="quantity" className="modal-input" type="number" step="1" required />
          </div>
          <div className="modal-field">
            <label htmlFor="movement-date">Movement date</label>
            <input id="movement-date" name="occurredDate" className="modal-input" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required />
          </div>
          <div className="modal-field">
            <label htmlFor="movement-lot">Lot number (optional)</label>
            <input id="movement-lot" name="lotNumber" className="modal-input" maxLength={100} />
          </div>
          <div className="modal-field">
            <label htmlFor="movement-expiry">Expiry date (required for write-off)</label>
            <input id="movement-expiry" name="expiryDate" className="modal-input" type="date" required={movementType === "expired"} />
          </div>
          {movementType === "received" && (
            <div className="modal-field">
              <label htmlFor="movement-unit-cost">Received unit cost (optional, EGP)</label>
              <input id="movement-unit-cost" name="unitCost" className="modal-input" type="number" min="0" step="0.01" />
            </div>
          )}
          {movementType === "consumption" && (
            <div className="modal-field">
              <label htmlFor="movement-procedure">Procedure (optional)</label>
              <input id="movement-procedure" name="procedure" className="modal-input" maxLength={120} />
            </div>
          )}
          <div className="modal-field">
            <label htmlFor="movement-notes">Notes (optional)</label>
            <input id="movement-notes" name="notes" className="modal-input" maxLength={500} />
          </div>
        </div>
        {error && <p role="alert" className="m-error">{error}</p>}
        {success && <p role="status" className="m-success">{success}</p>}
        <button type="submit" className="button button-primary" disabled={!hasItems || saving}>
          {saving ? "Saving movement…" : "Record movement"}
        </button>
        {!hasItems && <p role="status">Add an inventory item before recording stock movements.</p>}
      </form>

      <div className="table-wrap">
        <table className="data-table" aria-label="Recent inventory movements">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Item</th>
              <th scope="col">Movement</th>
              <th scope="col">Quantity change</th>
              <th scope="col">Lot</th>
              <th scope="col">Expiry</th>
              <th scope="col">Procedure</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {movementCount === 0 ? (
              <tr><td colSpan={8}>No stock movements have been recorded yet.</td></tr>
            ) : movements.map((movement) => (
              <tr key={movement.id}>
                <td>{new Date(movement.occurredAtIso).toLocaleDateString("en-GB")}</td>
                <td>{movement.itemName}</td>
                <td>{MOVEMENT_LABELS[movement.movementType] ?? movement.movementType}</td>
                <td>{movement.quantityDelta > 0 ? "+" : ""}{movement.quantityDelta} {movement.unit}</td>
                <td>{movement.lotNumber || "—"}</td>
                <td>{movement.expiryDate || "—"}</td>
                <td>{movement.procedure || "—"}</td>
                <td>{movement.notes || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="page-header-sub">Showing the latest {movementCount} movements. A received inventory shipment is not automatically entered as an expense.</p>
    </section>
  );
}
