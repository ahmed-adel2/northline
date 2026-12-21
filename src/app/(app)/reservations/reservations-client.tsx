"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { fmtDate, fmtTime, waLink } from "@/lib/format";
import { confirmAppointmentReservation } from "@/app/(public)/contact/actions";
import { declineAppointmentReservation, resolveCancellationRequest } from "./actions";

type Reservation = {
  id: string;
  patientName: string;
  phone: string;
  visitReason: string;
  notes: string | null;
  requestedDate: string;
  requestedTime: string;
  preferredDoctorId: string | null;
  preferredDoctorName: string | null;
};

type Cancellation = {
  id: string;
  patientName: string;
  date: string;
  time: string;
  requestedAt: Date | null;
};

type RecoveryVisit = {
  id: string;
  patientName: string;
  phone: string;
  date: string;
  time: string;
  procedure: string;
  status: string;
  doctorName: string | null;
};

function ReservationCard({
  reservation,
  doctors,
  canManage,
}: {
  reservation: Reservation;
  doctors: Array<{ id: string; fullName: string }>;
  canManage: boolean;
}) {
  const [confirmState, confirmAction, confirming] = useActionState<FormState, FormData>(
    confirmAppointmentReservation,
    { ok: false },
  );
  const [declineState, declineAction, declining] = useActionState<FormState, FormData>(
    declineAppointmentReservation,
    { ok: false },
  );

  return (
    <article className="card" style={{ padding: "1.25rem", display: "grid", gap: "1rem" }}>
      <div>
        <h3 style={{ margin: 0 }}>{reservation.patientName}</h3>
        <p style={{ margin: "0.35rem 0", color: "var(--clinic-muted)" }}>
          {reservation.phone} · {fmtDate(reservation.requestedDate)} at {fmtTime(reservation.requestedTime)}
        </p>
        <p style={{ margin: "0.35rem 0" }}>Visit reason: {reservation.visitReason}</p>
        {reservation.preferredDoctorName && <p style={{ margin: "0.35rem 0" }}>Preferred dentist: {reservation.preferredDoctorName}</p>}
        {reservation.notes && <p style={{ margin: "0.35rem 0", whiteSpace: "pre-wrap" }}>Patient note: {reservation.notes}</p>}
      </div>

      <form action={confirmAction} style={{ display: "grid", gap: "0.75rem" }}>
        <input type="hidden" name="reservationId" value={reservation.id} />
        <fieldset disabled={!canManage} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
         <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
          <label>
            Dentist
            <select className="modal-select" name="doctorId" defaultValue={reservation.preferredDoctorId ?? ""}>
              <option value="">Assign later</option>
              {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>)}
            </select>
          </label>
          <label>
            Room
            <input className="modal-input" name="room" maxLength={60} placeholder="Optional" />
          </label>
          <label>
            Appointment amount (EGP)
            <input className="modal-input" name="amount" type="number" min="0" max="100000000" step="0.01" defaultValue="0" required />
          </label>
        </div>
        {confirmState.error && <p className="m-error" role="alert">{confirmState.error}</p>}
        <button className="button button-primary" type="submit" disabled={!canManage || confirming} title={!canManage ? "Read-only access" : undefined}>
          {confirming ? "Confirming…" : "Confirm appointment"}
        </button>
        </fieldset>
      </form>

      <form action={declineAction} style={{ display: "grid", gap: "0.65rem" }}>
        <input type="hidden" name="reservationId" value={reservation.id} />
        <fieldset disabled={!canManage} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
         <label>
          Decline note (optional)
          <input className="modal-input" name="reason" maxLength={300} placeholder="A brief reason for the patient" />
        </label>
        {declineState.error && <p className="m-error" role="alert">{declineState.error}</p>}
        <button className="button button-secondary" type="submit" disabled={!canManage || declining} title={!canManage ? "Read-only access" : undefined}>
          {declining ? "Declining…" : "Decline request"}
        </button>
        </fieldset>
      </form>
    </article>
  );
}

function CancellationCard({ cancellation, canManage }: { cancellation: Cancellation; canManage: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    resolveCancellationRequest,
    { ok: false },
  );

  return (
    <article className="card" style={{ padding: "1.25rem", display: "grid", gap: "0.75rem" }}>
      <div>
        <h3 style={{ margin: 0 }}>{cancellation.patientName}</h3>
        <p style={{ margin: "0.35rem 0", color: "var(--clinic-muted)" }}>
          {fmtDate(cancellation.date)} at {fmtTime(cancellation.time)}
        </p>
      </div>
      {state.error && <p className="m-error" role="alert">{state.error}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
        <form action={action}>
          <input type="hidden" name="appointmentId" value={cancellation.id} />
          <input type="hidden" name="resolution" value="approve" />
          <button className="button button-primary" type="submit" disabled={!canManage || pending} title={!canManage ? "Read-only access" : undefined}>
            Approve cancellation
          </button>
        </form>
        <form action={action}>
          <input type="hidden" name="appointmentId" value={cancellation.id} />
          <input type="hidden" name="resolution" value="decline" />
          <button className="button button-secondary" type="submit" disabled={!canManage || pending} title={!canManage ? "Read-only access" : undefined}>
            Keep appointment
          </button>
        </form>
      </div>
    </article>
  );
}

export function ReservationQueueClient({
  reservations,
  cancellations,
  recovery,
  doctors,
  canManage,
}: {
  reservations: Reservation[];
  cancellations: Cancellation[];
  recovery: RecoveryVisit[];
  doctors: Array<{ id: string; fullName: string }>;
  canManage: boolean;
}) {
  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <div className="page-header">
        <div>
          <h1>Appointment requests</h1>
          <p className="page-header-sub">{canManage ? "Review patient requests and cancellation requests. Confirmations and decisions appear in the patient account only when the patient has opted in." : "Read-only view of pending patient booking and cancellation requests."}</p>
        </div>
      </div>

      <section aria-labelledby="pending-requests-title" style={{ display: "grid", gap: "0.85rem" }}>
        <div className="card-header">
          <h2 id="pending-requests-title">New booking requests <span className={`badge min-h-7 ml-1 ${reservations.length > 0 ? 'text-red-600 bg-red-100' : 'bg-gray-100'}`}>{reservations.length}</span></h2>
        </div>
        {reservations.length ? (
          reservations.map((reservation) => (
          <ReservationCard key={reservation.id} reservation={reservation} doctors={doctors} canManage={canManage} />
          ))
        ) : (
          <div className="card" style={{ padding: "1.5rem" }}>
            <p style={{ margin: 0 }}>No appointment requests are waiting for review.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="cancellation-requests-title" style={{ display: "grid", gap: "0.85rem" }}>
        <div className="card-header">
          <h2 id="cancellation-requests-title">Cancellation requests <span className={`badge min-h-7 ml-1 ${cancellations.length > 0 ? 'text-red-600 bg-red-100' : 'bg-gray-100'}`}>{cancellations.length}</span></h2>
        </div>
        {cancellations.length ? (
          cancellations.map((cancellation) => (
          <CancellationCard key={cancellation.id} cancellation={cancellation} canManage={canManage} />
          ))
        ) : (
          <div className="card" style={{ padding: "1.5rem" }}>
            <p style={{ margin: 0 }}>No cancellation requests are waiting for review.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="recovery-queue-title" style={{ display: "grid", gap: "0.85rem" }}>
        <div className="card-header">
          <h2 id="recovery-queue-title">No-show &amp; cancelled recovery <span className={`badge min-h-7 ml-1 ${recovery.length > 0 ? "badge-pending" : "bg-gray-100"}`}>{recovery.length}</span></h2>
        </div>
        {recovery.length ? (
          <div className="card" style={{ padding: "0.5rem 1.25rem" }}>
            <ul className="m-list" style={{ gridTemplateColumns: "1fr" }}>
              {recovery.map((visit) => {
                const internationalPhone = visit.phone.startsWith("01") && visit.phone.length === 11
                  ? `2${visit.phone}`
                  : visit.phone;
                const message = `Hello ${visit.patientName}, we noticed we missed you for your ${visit.procedure} appointment on ${fmtDate(visit.date)}. Would you like to pick a new time with us at Northline Dental Clinic?`;
                return (
                  <li key={visit.id}>
                    <div className="m-row">
                      <div className="m-row-main">
                        <span className="m-row-title">{visit.patientName}</span>
                        <span className={`badge badge-${visit.status}`}>{visit.status}</span>
                      </div>
                      <div className="m-row-sub">
                        {fmtDate(visit.date)} at {fmtTime(visit.time)} · {visit.procedure}
                        {visit.doctorName ? ` · ${visit.doctorName}` : ""} · {visit.phone}
                      </div>
                      <span className="m-row-end">
                        <a
                          href={waLink(internationalPhone, message)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button-secondary"
                        >
                          WhatsApp rebook
                        </a>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="card" style={{ padding: "1.5rem" }}>
            <p style={{ margin: 0 }}>No cancelled or no-show visits in the last 14 days.</p>
          </div>
        )}
      </section>
    </div>
  );
}
