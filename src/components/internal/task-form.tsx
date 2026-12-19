"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/form";

const TYPES = ["Call", "Invoice", "Inventory", "Clinical", "Admin", "Finance", "Lab"];

export function TaskForm({
  action, patients, staff, readOnly = false,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  patients: { id: string; label: string }[]; staff: string[];
  readOnly?: boolean;
}) {
  const [state, run, pending] = useActionState(action, { ok: false } as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form action={run} ref={ref} className="m-form">
      {readOnly && <p className="m-empty" role="status">Read-only view. Changes cannot be made with this account.</p>}
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
       <div className="m-grid">
        <label className="m-field m-span">Task *
          <input name="title" required minLength={3} />
        </label>
        <label className="m-field">Type
          <select name="type" defaultValue="Admin">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label className="m-field">Priority
          <select name="priority" defaultValue="medium">
            <option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </select>
        </label>
        <label className="m-field">Due
          <input name="dueDate" type="date" />
        </label>
        <label className="m-field">Assigned to
          <input name="assignedTo" list="staff-names" />
          <datalist id="staff-names">{staff.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label className="m-field m-span">Patient
          <select name="patientId" defaultValue="">
            <option value="">None</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className="m-field m-span">Details
          <textarea name="description" rows={2} />
        </label>
      </div>
      {!readOnly && state.error && <p className="m-error" role="alert">{state.error}</p>}
      {!readOnly && state.ok && <p className="m-ok" role="status">Task added.</p>}
      <div className="m-actions">
        <button className="button button-primary" disabled={readOnly || pending} title={readOnly ? "Read-only access" : undefined}>{pending ? "Adding…" : "Add task"}</button>
      </div>
      </fieldset>
    </form>
  );
}
