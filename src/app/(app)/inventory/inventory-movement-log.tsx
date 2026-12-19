"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InventoryItem } from "@/db";
import { addDays, downloadCsv, fmtDate, todayISO } from "@/lib/format";
import { useScrollEdge } from "@/lib/use-scroll-edge";
import { recordInventoryMovement } from "./actions";

type HistoryExportRange = "last-week" | "last-month" | "all-history";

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
  canWrite,
}: {
  items: InventoryItem[];
  movements: MovementRow[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [movementType, setMovementType] = useState("received");
  const [historyExportRange, setHistoryExportRange] = useState<HistoryExportRange>("all-history");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const hasItems = items.length > 0;

  const movementCount = movements.length;
  const visibleMovements = movements.slice(0, 10);
  const { wrapRef: movementTableWrapRef, scrollEdge: movementScrollEdge } = useScrollEdge(
    movementCount,
    "none",
    { onlyEnd: true },
  );

  const handleExportMovementHistory = () => {
    const today = todayISO();
    const cutoff = historyExportRange === "last-week"
      ? addDays(today, -6)
      : historyExportRange === "last-month"
        ? addDays(today, -29)
        : null;
    const exportMovements = movements.filter((movement) => {
      const movementDate = movement.occurredAtIso.slice(0, 10);
      return cutoff === null || (movementDate >= cutoff && movementDate <= today);
    });
    const rows = exportMovements.map((movement) => [
      movement.occurredAtIso.slice(0, 10),
      movement.itemName,
      MOVEMENT_LABELS[movement.movementType] ?? movement.movementType,
      movement.quantityDelta,
      movement.unit,
      movement.lotNumber ?? "",
      movement.expiryDate ?? "",
      movement.unitCost ?? "",
      movement.procedure ?? "",
      movement.notes ?? "",
    ]);

    downloadCsv(
      `Northline-Inventory-Movements-${historyExportRange}-${today}.csv`,
      ["Date", "Item", "Movement", "Quantity Change", "Unit", "Lot", "Expiry", "Unit Cost (EGP)", "Procedure", "Notes"],
      rows,
    );
  };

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
       <fieldset disabled={!canWrite} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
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
        <button type="submit" className="button button-primary" disabled={!canWrite || !hasItems || saving} title={!canWrite ? "Read-only access" : undefined}>
          {saving ? "Saving movement…" : "Record movement"}
        </button>
        {!hasItems && <p role="status">Add an inventory item before recording stock movements.</p>}
       </fieldset>
      </form>

      <div className="history-export-toolbar">
        <p className="history-export-count">
          Showing {visibleMovements.length} of {movementCount} movements (maximum 10).
        </p>
        <div className="history-export-controls">
          <label className="history-export-label" htmlFor="inventory-history-range">
            <span className="ml-2">Export history</span>
            <select
              id="inventory-history-range"
              className="history-export-select"
              value={historyExportRange}
              onChange={(event) => {
                const range = event.target.value;
                if (range === "last-week" || range === "last-month" || range === "all-history") {
                  setHistoryExportRange(range);
                }
              }}
            >
              <option value="last-week">Last week (7 days)</option>
              <option value="last-month">Last month (30 days)</option>
              <option value="all-history">All history</option>
            </select>
          </label>
          <button type="button" className="button button-secondary mr-2" onClick={handleExportMovementHistory}>
            Download for Excel
          </button>
        </div>
      </div>

      <div
        className="table-wrap inventory-movement-table-wrap"
        data-scroll-edge={movementScrollEdge}
        ref={movementTableWrapRef}
        role="region"
        aria-label="Inventory movement history. Scroll horizontally to view all columns."
        tabIndex={0}
      >
        <table className="data-table inventory-movement-data-table" aria-label="Recent inventory movements">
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
            ) : visibleMovements.map((movement) => (
              <tr key={movement.id}>
                <td>{fmtDate(movement.occurredAtIso.slice(0, 10))}</td>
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
      <p className="page-header-sub">A received inventory shipment is not automatically entered as an expense.</p>
    </section>
  );
}
