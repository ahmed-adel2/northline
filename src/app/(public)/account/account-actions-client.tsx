"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { markPatientNotificationRead, setPortalNotificationsEnabled } from "./actions";
import { usePublicLocale } from "@/components/public/public-locale-provider";

export function PatientNotificationPreference({ enabled }: { enabled: boolean }) {
  const { isAr } = usePublicLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(
    setPortalNotificationsEnabled,
    { ok: false },
  );

  return (
    <form action={action} className="patient-notification-preference">
      <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
      <div>
        <strong>
          {enabled
            ? isAr ? "التحديثات داخل التطبيق مفعّلة" : "In-app updates are on"
            : isAr ? "التحديثات داخل التطبيق متوقفة" : "In-app updates are off"}
        </strong>
        <p>
          {isAr
            ? "تظهر التحديثات هنا عند تسجيل الدخول. لا يتم إرسال رسائل بريد إلكتروني أو نصية أو واتساب."
            : "Updates appear here when you sign in. No email, text or WhatsApp messages are sent."}
        </p>
        {state.error && <p role="alert">{state.error}</p>}
        {state.ok && <p role="status">{isAr ? "تم تحديث تفضيلك." : "Your preference has been updated."}</p>}
      </div>
      <button className="button button-outline border-green-600" type="submit" disabled={pending}>
        {pending
          ? isAr ? "جارٍ الحفظ…" : "Saving…"
          : enabled
            ? isAr ? "إيقاف التحديثات" : "Turn off updates"
            : isAr ? "تفعيل التحديثات" : "Turn on updates"}
      </button>
    </form>
  );
}

export function MarkPatientNotificationRead({ notificationId }: { notificationId: string }) {
  const { isAr } = usePublicLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(
    markPatientNotificationRead,
    { ok: false },
  );

  return (
    <form action={action}>
      <input type="hidden" name="notificationId" value={notificationId} />
      <button className="button button-link border-green-600" type="submit" disabled={pending}>
        {pending ? (isAr ? "جارٍ الحفظ…" : "Saving…") : (isAr ? "تحديد كمقروء" : "Mark viewed")}
      </button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.ok && <p role="status">{isAr ? "تم التحديد كمقروء." : "Marked as viewed."}</p>}
    </form>
  );
}
