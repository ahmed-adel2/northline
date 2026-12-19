"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { formatCurrency } from "@/lib/format";
import { ArrowUpRight } from "@/components/icons";
import { useScrollEdge } from "@/lib/use-scroll-edge";
import { addInventoryItem, deleteInventoryItem, updateInventoryItem } from "./actions";
import { InventoryItem } from "@/db";

const CATEGORIES = ["All", "Restorative", "Hygiene", "Anaesthesia", "PPE", "Impressions", "Prosthetics", "Sterilisation"];

function InventoryItemActions({
  item,
  disabled,
  onEdit,
  onDelete,
}: {
  item: InventoryItem;
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = `inventory-actions-${item.id}`;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const closeOnViewportChange = () => setOpen(false);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("scroll", closeOnViewportChange, true);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("scroll", closeOnViewportChange, true);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [open]);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }

    const bounds = triggerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const menuWidth = 192;
    const menuHeight = 100;
    const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = bounds.bottom + menuHeight + 8 <= window.innerHeight
      ? bounds.bottom + 6
      : Math.max(8, bounds.top - menuHeight - 6);
    setMenuPosition({ top, left });
    setOpen(true);
  };

  return (
    <div className="inventory-actions-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="inventory-actions-trigger"
        aria-label={`More actions for ${item.name}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={toggleMenu}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && menuPosition && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="inventory-actions-menu-items"
          role="group"
          aria-label={`Actions for ${item.name}`}
          style={{ position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", bottom: "auto" }}
        >
          <button type="button" disabled={disabled} onClick={() => { setOpen(false); onEdit(); }}>
            Edit item
          </button>
          <button
            type="button"
            className="inventory-actions-menu-delete"
            disabled={disabled}
            onClick={() => { setOpen(false); onDelete(); }}
          >
            Delete item
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function InventoryClient({ initialItems, canWrite }: { initialItems: InventoryItem[]; canWrite: boolean }) {
  const router = useRouter();
  const items = initialItems;
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editModalItem, setEditModalItem] = useState<InventoryItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editQuantityChange, setEditQuantityChange] = useState("0");
  const [editMinQty, setEditMinQty] = useState("");
  const [editCost, setEditCost] = useState("");
  const [editSupplier, setEditSupplier] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // New item form state
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Restorative");
  const [newUnit, setNewUnit] = useState("syringe");
  const [newQty, setNewQty] = useState("10");
  const [newMinQty, setNewMinQty] = useState("5");
  const [newCost, setNewCost] = useState("150");
  const [newSupplier, setNewSupplier] = useState("Dentsply Sirona Egypt");

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.supplier && item.supplier.toLowerCase().includes(search.toLowerCase())) ||
        item.sku.toLowerCase().includes(search.toLowerCase());
      const matchCategory =
        categoryFilter === "All" ||
        item.category.toLowerCase() === categoryFilter.toLowerCase();
      return matchSearch && matchCategory;
    });
  }, [items, search, categoryFilter]);

  const { wrapRef: inventoryTableWrapRef, scrollEdge: inventoryScrollEdge } = useScrollEdge(
    filteredItems.length,
    "none",
  );
  const lowStock = useMemo(() => items.filter((i) => i.status === "low" || i.status === "out-of-stock"), [items]);
  const inStockCount = useMemo(() => items.filter((i) => i.status === "in-stock").length, [items]);
  const totalValue = useMemo(() => items.reduce((s, i) => s + i.quantity * (parseFloat(i.unitCost) || 0), 0), [items]);

  // Handle Add Item in DB
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const fd = new FormData();
    fd.append("name", newName);
    fd.append("category", newCategory);
    fd.append("unit", newUnit);
    fd.append("quantity", newQty);
    fd.append("minQuantity", newMinQty);
    fd.append("unitCost", newCost);
    fd.append("supplier", newSupplier);

    try {
      const res = await addInventoryItem(fd);
      if (!res.ok) {
        alert(res.error ?? "Failed to add inventory item.");
        return;
      }
      setIsAddModalOpen(false);
      setNewName("");
      router.refresh();
    } catch (err) {
      alert("Failed to add inventory item: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  const openEditItem = (item: InventoryItem) => {
    setEditModalItem(item);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditQuantityChange("0");
    setEditMinQty(String(item.minQuantity));
    setEditCost(item.unitCost);
    setEditSupplier(item.supplier ?? "");
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalItem) return;

    const formData = new FormData();
    formData.set("id", editModalItem.id);
    formData.set("name", editName);
    formData.set("category", editCategory);
    formData.set("quantityChange", editQuantityChange);
    formData.set("minQuantity", editMinQty);
    formData.set("unitCost", editCost);
    formData.set("supplier", editSupplier);

    setSubmitting(true);
    try {
      const result = await updateInventoryItem(formData);
      if (!result.ok) {
        alert(result.error ?? "Failed to update the inventory item.");
        return;
      }
      setEditModalItem(null);
      router.refresh();
    } catch (error) {
      alert("Failed to update the inventory item: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    if (!window.confirm(`Delete ${item.name} (${item.sku})? Items with stock history cannot be deleted.`)) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await deleteInventoryItem(item.id);
      if (!result.ok) {
        alert(result.error ?? "Failed to delete the inventory item.");
        return;
      }
      router.refresh();
    } catch (error) {
      alert("Failed to delete the inventory item: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="inventory-wrap">
      <div className="page-header">
        <div>
          <div className="page-header-tag">
            <span>Stock &amp; Sterilization Supplies</span>
          </div>
          <h1>Dental Inventory</h1>
          <p className="page-header-sub">Biomaterials, restorative composites, instruments, and reorder thresholds synced to Database</p>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={() => setIsAddModalOpen(true)} disabled={!canWrite} title={!canWrite ? "Read-only access" : undefined}>
            <span>Add inventory item</span> <ArrowUpRight />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid kpi-grid-4" style={{ marginBottom: "1.5rem" }}>
        {[
          { label: "Total SKUs", value: String(items.length), sub: "Tracked clinical items", isDanger: false },
          { label: "Healthy Stock", value: String(inStockCount), sub: "Above minimum reorder level", isDanger: false },
          { label: "Reorder Required", value: String(lowStock.length), sub: "Below minimum safety threshold", isDanger: lowStock.length > 0 },
          { label: "Inventory Valuation", value: `EGP ${formatCurrency(totalValue)}`, sub: "Current on-hand cost", isDanger: false },
        ].map((kpi) => (
          <div key={kpi.label} className={`kpi-card ${kpi.isDanger ? "kpi-card-danger" : ""}`}>
            <span className="kpi-label">{kpi.label}</span>
            <span className="kpi-value">{kpi.value}</span>
            <span style={{ fontSize: "0.75rem", color: "var(--clinic-muted)", marginTop: "0.2rem" }}>
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* Filter Bar with Search and Chips */}
      <div className="filter-bar">
        <input
          type="text"
          placeholder="Search by SKU, product name, or supplier..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="filter-search"
        />
        <div className="filter-chips">
          {CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat}
              className={`filter-chip ${categoryFilter === cat ? "active" : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === "All" ? "All Categories" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="table-wrap card inventory-table-wrap" data-scroll-edge={inventoryScrollEdge} ref={inventoryTableWrapRef} role="region" aria-label="Inventory items table. Scroll horizontally to view all columns." tabIndex={0}>
        <table className="data-table inventory-data-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Material / Item Name</th>
              <th>Category</th>
              <th>Stock</th>
              <th>Min safety level</th>
              <th>Unit cost</th>
              <th>Supplier</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => (
              <tr key={item.id}>
                <td data-label="SKU" style={{ fontWeight: 650, fontFamily: "var(--font-geist-mono)" }}>{item.sku}</td>
                <td data-label="Material / Item Name" style={{ fontWeight: 600 }}>{item.name}</td>
                <td data-label="Category">{item.category}</td>
                <td data-label="Stock">
                  <strong>{item.quantity}</strong> {item.unit}s
                </td>
                <td data-label="Min safety level">{item.minQuantity} {item.unit}s</td>
                <td data-label="Unit cost" style={{ fontFamily: "var(--font-geist-mono)" }}>EGP {formatCurrency(parseFloat(item.unitCost) || 0)}</td>
                <td data-label="Supplier">{item.supplier || "—"}</td>
                <td data-label="Status">
                  <span className={`badge badge-${item.status}`}>{item.status}</span>
                </td>
                <td data-label="Action">
                  <InventoryItemActions
                    item={item}
                    disabled={!canWrite || submitting}
                    onEdit={() => openEditItem(item)}
                    onDelete={() => void handleDeleteItem(item)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Item Modal */}
      {canWrite && isAddModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Supply Chain Management</span>
                <h2>Add Inventory Item</h2>
                <p>Register a new clinical consumable, instrument, or material to stock</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddItem} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-field">
                  <label>
                    Item / Product Name
                    <span className="modal-field-hint">Brand &amp; specification</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Composite Resin A2 (Filtek Supreme)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label>
                      Category
                      <span className="modal-field-hint">Classification</span>
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="modal-select"
                    >
                      {CATEGORIES.filter((c) => c !== "All").map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="modal-field">
                    <label>
                      Unit of Measure
                      <span className="modal-field-hint">Packaging type</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      placeholder="e.g. syringe, box, pack, bottle, pair"
                      className="modal-input"
                    />
                  </div>
                </div>

                <div className="modal-grid-3">
                  <div className="modal-field">
                    <label>
                      Initial Qty
                      <span className="modal-field-hint">Opening count</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={newQty}
                      onChange={(e) => setNewQty(e.target.value)}
                      className="modal-input"
                      placeholder="0"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Min Safety Level
                      <span className="modal-field-hint">Reorder alert trigger</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={newMinQty}
                      onChange={(e) => setNewMinQty(e.target.value)}
                      className="modal-input"
                      placeholder="5"
                    />
                  </div>

                  <div className="modal-field">
                    <label>
                      Unit Cost (EGP)
                      <span className="modal-field-hint">Cost per unit</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={newCost}
                      onChange={(e) => setNewCost(e.target.value)}
                      className="modal-input"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                <div className="modal-field">
                  <label>
                    Supplier / Medical Distributor
                    <span className="modal-field-hint">Vendor contact</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 3M Dental Egypt, Dentsply Sirona, Henry Schein"
                    value={newSupplier}
                    onChange={(e) => setNewSupplier(e.target.value)}
                    className="modal-input"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setIsAddModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="button button-primary">
                  {submitting ? "Saving to database..." : "Add to Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {canWrite && editModalItem && (
        <div className="modal-backdrop" onClick={() => setEditModalItem(null)}>
          <div className="modal-card modal-card-lg" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header-strip">
              <div className="modal-header-titles">
                <span className="modal-category-badge">Inventory maintenance</span>
                <h2>Edit {editModalItem.name}</h2>
                <p>Update item details or adjust on-hand stock; stock changes are recorded in movement history.</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditModalItem(null)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdateItem} style={{ display: "contents" }}>
              <div className="modal-body">
                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-name">Item name</label>
                    <input
                      id="edit-inventory-name"
                      className="modal-input"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-category">Category</label>
                    <select
                      id="edit-inventory-category"
                      className="modal-select"
                      value={editCategory}
                      onChange={(event) => setEditCategory(event.target.value)}
                      required
                    >
                      {CATEGORIES.filter((category) => category !== "All").map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="modal-info-banner">
                  Unit: <strong>{editModalItem.unit}</strong> · Current stock: <strong>{editModalItem.quantity}</strong>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-quantity">
                      Stock change (+ to increase, - to decrease)
                    </label>
                    <input
                      id="edit-inventory-quantity"
                      className="modal-input"
                      type="number"
                      step="1"
                      min={-editModalItem.quantity}
                      max={1000000 - editModalItem.quantity}
                      value={editQuantityChange}
                      onChange={(event) => setEditQuantityChange(event.target.value)}
                      required
                    />
                    <span className="modal-field-hint">Use 0 to leave the quantity unchanged.</span>
                  </div>
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-minimum">Minimum safety level</label>
                    <input
                      id="edit-inventory-minimum"
                      className="modal-input"
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      value={editMinQty}
                      onChange={(event) => setEditMinQty(event.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="modal-grid-2">
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-cost">Unit cost (EGP)</label>
                    <input
                      id="edit-inventory-cost"
                      className="modal-input"
                      type="number"
                      min="0"
                      max="1000000000"
                      step="0.01"
                      value={editCost}
                      onChange={(event) => setEditCost(event.target.value)}
                      required
                    />
                  </div>
                  <div className="modal-field">
                    <label htmlFor="edit-inventory-supplier">Supplier</label>
                    <input
                      id="edit-inventory-supplier"
                      className="modal-input"
                      value={editSupplier}
                      onChange={(event) => setEditSupplier(event.target.value)}
                      maxLength={120}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setEditModalItem(null)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  {submitting ? "Saving changes..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
