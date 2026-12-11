"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { markPatientNotificationRead, setPortalNotificationsEnabled } from "./actions";

export function PatientNotificationPreference({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    setPortalNotificationsEnabled,
    { ok: false },
  );

  return (
    <form action={action} className="patient-notification-preference">
      <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
      <div>
        <strong>{enabled ? "In-app updates are on" : "In-app updates are off"}</strong>
        <p>Updates appear here when you sign in. No email, text or WhatsApp messages are sent.</p>
        {state.error && <p role="alert">{state.error}</p>}
        {state.ok && <p role="status">Your preference has been updated.</p>}
      </div>
      <button className="button button-outline border-green-600" type="submit" disabled={pending}>
        {pending ? "Saving…" : enabled ? "Turn off updates" : "Turn on updates"}
      </button>
    </form>
  );
}

export function MarkPatientNotificationRead({ notificationId }: { notificationId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    markPatientNotificationRead,
    { ok: false },
  );

  return (
    <form action={action}>
      <input type="hidden" name="notificationId" value={notificationId} />
      <button className="button button-link border-green-600" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Mark viewed"}
      </button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.ok && <p role="status">Marked as viewed.</p>}
    </form>
  );
}
