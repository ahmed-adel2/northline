"use client";

import { useActionState } from "react";
import type { Patient } from "@/db";
import type { FormState } from "@/lib/form";

export type PatientDefaults = Partial<{
  fullName: string; dob: string | null; gender: string | null; phone: string; email: string | null;
  nationalId: string | null; address: string | null; bloodType: string | null; allergies: string[];
  medicalHistory: string | null; currentMedications: string | null;
  insuranceProvider: string | null; insuranceMemberId: string | null; notes: string | null; loyaltyPoints: number;
  status: Patient["status"]; archivedAt: Date | null;
}>;

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function PatientForm({
  action, defaults = {}, submitLabel, readOnly = false,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  defaults?: PatientDefaults;
  submitLabel: string;
  readOnly?: boolean;
}) {
  const [state, run, pending] = useActionState(action, { ok: false } as FormState);
  const d = defaults;
  return (
    <form action={run} className="m-form" noValidate={false}>
      {readOnly && <p className="m-empty" role="status">Read-only view. Changes cannot be made with this account.</p>}
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
       <div className="m-grid">
        <label className="m-field m-span">Full name *
          <input name="fullName" required defaultValue={d.fullName} autoComplete="off" />
        </label>
        {d.status !== undefined && d.archivedAt === null && (
          <label className="m-field">Patient status
            <select name="status" defaultValue={d.status}>
              <option value="active">Active</option>
              <option value="overdue">Overdue</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        )}
        <label className="m-field">Phone *
          <input name="phone" type="tel" inputMode="tel" required defaultValue={d.phone} />
        </label>
        <label className="m-field">Email
          <input name="email" type="email" inputMode="email" defaultValue={d.email ?? ""} />
        </label>
        <label className="m-field">Date of birth
          <input name="dob" type="date" defaultValue={d.dob ?? ""} />
        </label>
        <label className="m-field">Gender
          <select name="gender" defaultValue={d.gender ?? ""}>
            <option value="">Not stated</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
        <label className="m-field">National ID
          <input name="nationalId" inputMode="numeric" defaultValue={d.nationalId ?? ""} />
        </label>
        <label className="m-field">Blood type
          <select name="bloodType" defaultValue={d.bloodType ?? ""}>
            <option value="">Unknown</option>
            {BLOOD.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label className="m-field m-span">Address
          <input name="address" defaultValue={d.address ?? ""} />
        </label>
        <label className="m-field m-span">Allergies (comma separated)
          <input name="allergies" defaultValue={(d.allergies ?? []).join(", ")} placeholder="Penicillin, Latex" />
        </label>
        <label className="m-field m-span">Medical history
          <textarea name="medicalHistory" rows={4} defaultValue={d.medicalHistory ?? ""} />
        </label>
        <label className="m-field m-span">Current medications
          <textarea name="currentMedications" rows={3} defaultValue={d.currentMedications ?? ""} />
        </label>
        <label className="m-field">Insurance provider
          <input name="insuranceProvider" defaultValue={d.insuranceProvider ?? ""} />
        </label>
        <label className="m-field">Member ID
          <input name="insuranceMemberId" defaultValue={d.insuranceMemberId ?? ""} />
        </label>
        <label className="m-field m-span">Administrative notes
          <textarea name="notes" rows={3} defaultValue={d.notes ?? ""} />
        </label>
        {typeof d.loyaltyPoints === "number" && (
          <label className="m-field m-span">Loyalty points balance
            <input
              name="loyaltyPoints"
              type="number"
              min="0"
              max="2147483647"
              step="1"
              inputMode="numeric"
              required
              defaultValue={d.loyaltyPoints}
            />
          </label>
        )}
      </div>
       {!readOnly && state.error && <p className="m-error" role="alert">{state.error}</p>}
       <div className="m-actions">
         <button className="button button-primary" disabled={readOnly || pending} title={readOnly ? "Read-only access" : undefined}>{pending ? "Saving…" : submitLabel}</button>
       </div>
      </fieldset>
    </form>
  );
}
