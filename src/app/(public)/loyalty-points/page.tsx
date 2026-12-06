import { auth, currentUser } from "@clerk/nextjs/server";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import {
  appointmentReservations,
  appointments,
  clinicSettings,
  getDb,
  patientNotifications,
  patients,
} from "@/db";
import { isNorthlineOrgMember } from "@/lib/auth";
import { fmtDate, fmtTime } from "@/lib/format";
import { MarkPatientNotificationRead, PatientNotificationPreference } from "./account-actions-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Patient Account — Northline Dental Clinic" };

function formatNoticeDate(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: process.env.NEXT_PUBLIC_CLINIC_TZ || "Africa/Cairo",
  }).format(value);
}

function appointmentStatus(status: string, cancellationRequestedAt: Date | null) {
  if (cancellationRequestedAt) return "Cancellation awaiting review";
  if (status === "confirmed") return "Confirmed";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return "Update";
}

export default async function LoyaltyPointsPage() {
  const { userId, orgId, orgSlug } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=/loyalty-points");
  if (await isNorthlineOrgMember(userId, orgId, orgSlug)) notFound();

  const db = getDb();
  const [settings] = await db
    .select({ loyaltyEnabled: clinicSettings.loyaltyEnabled })
    .from(clinicSettings)
    .limit(1);
  const loyaltyEnabled = settings?.loyaltyEnabled ?? true;

  const user = await currentUser();
  const primaryEmail = user?.primaryEmailAddress;
  const email = primaryEmail?.verification?.status === "verified"
    ? primaryEmail.emailAddress.trim().toLowerCase()
    : null;
  const primaryPhone = user?.primaryPhoneNumber;
  const username = user?.username?.trim() ?? "";
  const usernameIsPhone = /^\+?[\d\s().-]+$/.test(username) && username.replace(/\D/g, "").length >= 7;
  const phoneCandidates = [
    ...(primaryPhone?.verification?.status === "verified" ? [primaryPhone.phoneNumber] : []),
    ...(usernameIsPhone ? [username] : []),
  ].map((phone) => phone.replace(/\s+/g, ""));
  const matchConditions = [
    ...(email ? [sql`lower(trim(${patients.email})) = ${email}`] : []),
    ...phoneCandidates.map((phone) =>
      sql`regexp_replace(${patients.phone}, '[[:space:]]+', '', 'g') = ${phone}`
    ),
  ];
  const matches = matchConditions.length > 0
    ? await db
        .select({
          id: patients.id,
          fullName: patients.fullName,
          loyaltyPoints: patients.loyaltyPoints,
          portalNotificationsEnabled: patients.portalNotificationsEnabled,
        })
        .from(patients)
        .where(and(or(...matchConditions), isNull(patients.archivedAt)))
        .limit(2)
    : [];
  const patient = matches.length === 1 ? matches[0] : null;

  const [visitRows, reservationRows, notificationRows] = patient
    ? await Promise.all([
        db.select({
          id: appointments.id,
          date: appointments.apptDate,
          time: appointments.startTime,
          status: appointments.status,
          cancellationRequestedAt: appointments.cancellationRequestedAt,
        }).from(appointments)
          .where(and(
            eq(appointments.patientId, patient.id),
            inArray(appointments.status, ["confirmed", "completed", "cancelled"]),
          ))
          .orderBy(desc(appointments.apptDate), desc(appointments.startTime))
          .limit(50),
        db.select({
          id: appointmentReservations.id,
          date: appointmentReservations.requestedDate,
          time: appointmentReservations.requestedTime,
          status: appointmentReservations.status,
        }).from(appointmentReservations)
          .where(eq(appointmentReservations.patientId, patient.id))
          .orderBy(desc(appointmentReservations.createdAt))
          .limit(50),
        db.select({
          id: patientNotifications.id,
          title: patientNotifications.title,
          message: patientNotifications.message,
          scheduledAt: patientNotifications.scheduledAt,
          readAt: patientNotifications.readAt,
          createdAt: patientNotifications.createdAt,
        }).from(patientNotifications)
          .where(and(
            eq(patientNotifications.patientId, patient.id),
            isNull(patientNotifications.cancelledAt),
          ))
          .orderBy(desc(patientNotifications.createdAt))
          .limit(20),
      ])
    : [[], [], []];

  const now = new Date();

  return (
    <>
      <section
        className={`page-hero loyalty-hero patient-account-hero${patient && loyaltyEnabled ? " has-loyalty-balance" : ""}`}
        aria-labelledby="loyalty-title"
      >
        <div className="page-hero-copy">
          <h1 id="loyalty-title">Patient account</h1>
          <p className="hero-description">
            {patient ? `Welcome, ${patient.fullName}. Review appointment times, request updates and your clinic messages.` : "Sign in with the contact details linked to your patient record to view your account."}
          </p>
        </div>
        {patient && loyaltyEnabled && (
          <section className="loyalty-balance" aria-label="Your loyalty points balance">
            <span className="loyalty-balance-label">Loyalty points</span>
            <p className="loyalty-balance-value">{patient.loyaltyPoints.toLocaleString("en-EG")}</p>
            <span className="loyalty-balance-unit">{patient.loyaltyPoints === 1 ? "point" : "points"}</span>
          </section>
        )}
      </section>

      <section className="loyalty-details section-wrap patient-account-content" aria-labelledby="account-details-title">
        {!patient ? (
          <div className="loyalty-details-copy">
            <h2 id="account-details-title">Account not linked</h2>
            <p>We could not securely match this sign-in to a patient record. Check that your verified email or phone is the one the clinic has on file, or contact reception for help.</p>
            <a className="button button-primary" href="/contact">Contact the clinic</a>
          </div>
        ) : (
          <>
            <div className="loyalty-details-copy">
              <h2 id="account-details-title">Your appointments and updates</h2>
              <p>This account shows appointment dates and times, request status, loyalty points and in-app updates. Clinical and billing records are not shown here.</p>
              <PatientNotificationPreference enabled={patient.portalNotificationsEnabled} />
            </div>

            <section className="patient-account-section" aria-labelledby="patient-requests-title">
              <h3 id="patient-requests-title">Appointment requests</h3>
              {reservationRows.length ? (
                <ul className="patient-account-list">
                  {reservationRows.map((request) => (
                    <li key={request.id}>
                      <span>{fmtDate(request.date)} · {fmtTime(request.time)}</span>
                      <strong data-status={request.status === "pending" ? "pending" : request.status === "confirmed" ? "confirmed" : "neutral"}>
                        {request.status === "pending" ? "Waiting for clinic confirmation" : request.status === "confirmed" ? "Confirmed" : "Not confirmed"}
                      </strong>
                    </li>
                  ))}
                </ul>
              ) : <p className="patient-account-empty">No appointment requests are linked to your account.</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-visits-title">
              <h3 id="patient-visits-title">Visits</h3>
              {visitRows.length ? (
                <ul className="patient-account-list">
                  {visitRows.map((visit) => (
                    <li key={visit.id}>
                      <span>{fmtDate(visit.date)} · {fmtTime(visit.time)}</span>
                      <strong data-status={visit.cancellationRequestedAt ? "pending" : visit.status}>
                        {appointmentStatus(visit.status, visit.cancellationRequestedAt)}
                      </strong>
                    </li>
                  ))}
                </ul>
              ) : <p className="patient-account-empty">No confirmed or completed visits are linked to your account yet.</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-notifications-title">
              <h3 id="patient-notifications-title">In-app updates</h3>
              {notificationRows.length ? (
                <ul className="patient-account-list patient-notification-list">
                  {notificationRows.map((notice) => {
                    const scheduled = notice.scheduledAt && notice.scheduledAt > now;
                    return (
                      <li key={notice.id}>
                        <div className="patient-notification-copy">
                          <strong>{notice.title}</strong>
                          <p>{notice.message}</p>
                          <span>{scheduled ? `Scheduled for ${formatNoticeDate(notice.scheduledAt!)}` : notice.readAt ? "Viewed" : "Received"}</span>
                        </div>
                        <div className="patient-notification-meta">
                          <time dateTime={notice.createdAt.toISOString()}>
                            {formatNoticeDate(notice.createdAt)}
                          </time>
                          {!scheduled && !notice.readAt && (
                            <MarkPatientNotificationRead notificationId={notice.id} />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="patient-account-empty">No in-app updates yet.</p>}
            </section>
          </>
        )}
      </section>
    </>
  );
}
