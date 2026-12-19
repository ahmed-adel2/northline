"use client";

import { useActionState } from "react";
import { ConfirmButton } from "@/components/internal/confirm-button";
import { deleteClinicalNote } from "../../clinical/actions";

export function ClinicalNoteDeleteForm({
  patientId,
  noteId,
  noteDescription,
  readOnly = false,
}: {
  patientId: string;
  noteId: string;
  noteDescription: string;
  readOnly?: boolean;
}) {
  const [state, action, pending] = useActionState(deleteClinicalNote, { ok: false });

  return (
    <form action={action} className="clinical-note-delete-form">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="noteId" value={noteId} />
      <ConfirmButton
        className="button button-secondary m-danger clinical-note-delete-button"
        message={`Delete this ${noteDescription}? This cannot be undone.`}
        disabled={readOnly || pending}
        title={readOnly ? "Read-only access" : undefined}
      >
        {pending ? "Deleting…" : "Delete note"}
      </ConfirmButton>
      {state.error && <p className="m-error" role="alert">{state.error}</p>}
    </form>
  );
}
