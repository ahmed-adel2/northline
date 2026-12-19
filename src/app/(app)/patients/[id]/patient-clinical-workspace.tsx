"use client";

import { useActionState } from "react";
import type {
  ClinicalNote,
  ConsentTemplate,
  PatientConsent,
  TreatmentPlanApproval,
} from "@/db";
import { createClinicalNote, createConsentTemplate, recordPatientConsent, recordTreatmentPlanApproval } from "../../clinical/actions";
import { ClinicalNoteDeleteForm } from "./clinical-note-delete-form";

type AppointmentOption = { id: string; procedure: string; apptDate: string };
type PlanOption = { id: string; planNo: string; status: string; totalAmount: string };
type ClinicalNoteRecord = { note: ClinicalNote; authorName: string | null };
type ConsentTemplateOption = Pick<ConsentTemplate, "id" | "familyId" | "version" | "title">;
type ConsentRecord = Pick<
  PatientConsent,
  "id" | "titleSnapshot" | "templateVersion" | "signerName" | "signerType" |
  "signerRelationship" | "evidenceMethod" | "signedAt"
> & { witnessName: string | null };
type ApprovalRecord = Pick<
  TreatmentPlanApproval,
  "id" | "version" | "signerName" | "signerType" | "signerRelationship" | "signedAt"
> & { planNo: string; witnessName: string | null };

function Feedback({ state }: { state: { ok: boolean; error?: string } }) {
  if (state.error) return <p className="m-error" role="alert">{state.error}</p>;
  if (state.ok) return <p className="patient-form-success" role="status">Saved to the patient record.</p>;
  return null;
}

function signerFields(prefix: string) {
  return (
    <>
      <label className="m-field">
        Signer&apos;s full name
        <input name="signerName" required minLength={2} maxLength={160} autoComplete="name" />
      </label>
      <label className="m-field">
        Signing for
        <select name="signerType" defaultValue="patient">
          <option value="patient">Patient</option>
          <option value="guardian">Parent or guardian</option>
        </select>
      </label>
      <label className="m-field m-span">
        Relationship to patient (if guardian)
        <input name="signerRelationship" maxLength={120} />
      </label>
      <label className="patient-attestation m-span">
        <input type="checkbox" name="attested" value="yes" required />
        <span>{prefix}</span>
      </label>
    </>
  );
}

export function PatientClinicalWorkspace({
  patientId,
  notes,
  appointments,
  templates,
  consents,
  plans,
  approvals,
  canWriteClinical,
  canWritePlans,
  isVisitor,
}: {
  patientId: string;
  notes: ClinicalNoteRecord[];
  appointments: AppointmentOption[];
  templates: ConsentTemplateOption[];
  consents: ConsentRecord[];
  plans: PlanOption[];
  approvals: ApprovalRecord[];
  canWriteClinical: boolean;
  canWritePlans: boolean;
  isVisitor: boolean;
}) {
  const [noteState, noteAction, notePending] = useActionState(createClinicalNote, { ok: false });
  const [templateState, templateAction, templatePending] = useActionState(createConsentTemplate, { ok: false });
  const [consentState, consentAction, consentPending] = useActionState(recordPatientConsent, { ok: false });
  const [approvalState, approvalAction, approvalPending] = useActionState(recordTreatmentPlanApproval, { ok: false });
  const awaitingApproval = plans.filter((plan) => plan.status === "draft" || plan.status === "presented");
  const renderNotes = (records: ClinicalNoteRecord[]) => records.map(({ note, authorName }) => (
    <li key={note.id}>
      <div className="patient-record-heading">
        <div className="patient-record-meta">
          <strong>{note.noteType.replace("-", " ")}</strong>
          <time dateTime={note.createdAt.toISOString()}>{note.createdAt.toLocaleString()}</time>
        </div>
        {(canWriteClinical || isVisitor) && (
          <ClinicalNoteDeleteForm
            patientId={patientId}
            noteId={note.id}
            noteDescription={`${note.noteType.replace("-", " ")} clinical note`}
            readOnly={!canWriteClinical}
          />
        )}
      </div>
      <p>{note.body}</p>
      {note.tooth && <span className="patient-record-tag">Tooth {note.tooth}</span>}
      <span className="patient-record-tag">Recorded by {authorName ?? "clinic staff"}</span>
    </li>
  ));

  return (
    <section className="card patient-clinical-workspace" aria-labelledby="patient-clinical-title">
      <div className="patient-workspace-heading">
        <div>
          <h2 id="patient-clinical-title">Clinical record</h2>
          <p>Notes, consent evidence, and accepted treatment-plan versions.</p>
        </div>
      </div>

      <div className="patient-workspace-grid">
        <section className="patient-workspace-column" aria-labelledby="clinical-notes-title">
          <h3 id="clinical-notes-title">Clinical notes</h3>
          {(canWriteClinical || isVisitor) && <form action={noteAction} className="m-form patient-workspace-form">
              <input type="hidden" name="patientId" value={patientId} />
              <fieldset disabled={!canWriteClinical} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
              <div className="m-grid">
                <label className="m-field">
                  Note type
                  <select name="noteType" defaultValue="consultation">
                    <option value="consultation">Consultation</option>
                    <option value="procedure">Procedure</option>
                    <option value="follow-up">Follow-up</option>
                  </select>
                </label>
                <label className="m-field">
                  Related tooth (optional)
                  <input name="tooth" inputMode="numeric" pattern="[1-4][1-8]" maxLength={2} />
                </label>
                <label className="m-field m-span">
                  Appointment (optional)
                  <select name="appointmentId" defaultValue="">
                    <option value="">Not linked to an appointment</option>
                    {appointments.map((appointment) => (
                      <option key={appointment.id} value={appointment.id}>
                        {appointment.apptDate} · {appointment.procedure}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="m-field m-span">
                  Note
                  <textarea name="body" rows={4} minLength={3} maxLength={10000} required />
                </label>
              </div>
              {canWriteClinical && <Feedback state={noteState} />}
              <div className="m-actions">
                <button className="button button-primary" disabled={!canWriteClinical || notePending} title={!canWriteClinical ? "Read-only access" : undefined}>
                  {notePending ? "Saving…" : "Add clinical note"}
                </button>
              </div>
              </fieldset>
          </form>}

          {notes.length === 0 ? (
            <p className="m-empty">No clinical notes have been recorded.</p>
          ) : (
            <ol className="patient-record-list">
              {renderNotes(notes.slice(0, 3))}
            </ol>
          )}
          {notes.length > 3 && (
            <details className="patient-notes-more">
              <summary>Show {notes.length - 3} older clinical notes</summary>
              <ol className="patient-record-list">
                {renderNotes(notes.slice(3))}
              </ol>
            </details>
          )}
        </section>

        <section className="patient-workspace-column" aria-labelledby="consent-title">
          <h3 id="consent-title">Patient consent</h3>
          <p className="patient-workspace-note">
            Record a paper or witnessed in-person signature. This does not collect an electronic signature.
            Use clinic-approved wording; the app does not supply legal consent text.
          </p>

              {(canWriteClinical || isVisitor) && templates.length > 0 && (
                <form action={consentAction} className="m-form patient-workspace-form">
                  <input type="hidden" name="patientId" value={patientId} />
                  <fieldset disabled={!canWriteClinical} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
                  <div className="m-grid">
                    <label className="m-field m-span">
                      Consent template
                      <select name="templateId" required defaultValue="">
                        <option value="" disabled>Choose an active template</option>
                        {templates.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.title} · v{template.version}
                          </option>
                        ))}
                      </select>
                    </label>
                    {signerFields("I confirm that the signature was obtained and checked against this template.")}
                    <label className="m-field m-span">
                      Evidence method
                      <select name="evidenceMethod" defaultValue="paper">
                        <option value="paper">Signed paper copy checked</option>
                        <option value="in-person-witnessed">In-person signature witnessed</option>
                      </select>
                    </label>
                  </div>
                  {canWriteClinical && <Feedback state={consentState} />}
                  <div className="m-actions">
                    <button className="button button-primary" disabled={!canWriteClinical || consentPending} title={!canWriteClinical ? "Read-only access" : undefined}>
                      {consentPending ? "Saving…" : "Record consent"}
                    </button>
                  </div>
                  </fieldset>
                </form>
              )}

              {(canWriteClinical || isVisitor) && <details className="patient-template-editor" open={templates.length === 0}>
                <summary>{templates.length ? "Create or revise a consent template" : "Create the first consent template"}</summary>
                <form action={templateAction} className="m-form">
                  <input type="hidden" name="patientId" value={patientId} />
                  <fieldset disabled={!canWriteClinical} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
                  <div className="m-grid">
                    {templates.length > 0 && (
                      <label className="m-field m-span">
                        Base this version on
                        <select name="baseTemplateId" defaultValue="">
                          <option value="">Start a new template</option>
                          {templates.map((template) => (
                            <option key={template.id} value={template.id}>
                              {template.title} · v{template.version}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="m-field m-span">
                      Template title
                      <input name="title" required minLength={3} maxLength={160} />
                    </label>
                    <label className="m-field m-span">
                      Clinic-approved wording
                      <textarea name="body" rows={5} minLength={20} maxLength={15000} required />
                    </label>
                  </div>
                  {canWriteClinical && <Feedback state={templateState} />}
                  <div className="m-actions">
                    <button className="button button-secondary" disabled={!canWriteClinical || templatePending} title={!canWriteClinical ? "Read-only access" : undefined}>
                      {templatePending ? "Saving…" : "Save template version"}
                    </button>
                  </div>
                  </fieldset>
                </form>
              </details>}

          {consents.length === 0 ? (
            <p className="m-empty">No consent evidence has been recorded.</p>
          ) : (
            <ol className="patient-record-list">
              {consents.map((consent) => (
                <li key={consent.id}>
                  <div className="patient-record-meta">
                    <strong>{consent.titleSnapshot} · v{consent.templateVersion}</strong>
                    <time dateTime={consent.signedAt.toISOString()}>{consent.signedAt.toLocaleString()}</time>
                  </div>
                  <p>
                    {consent.signerName} ({consent.signerType === "guardian" ? consent.signerRelationship : "patient"})
                    {" · "}{consent.evidenceMethod === "paper" ? "paper copy checked" : "witnessed in person"}
                  </p>
                  <span className="patient-record-tag">Recorded by {consent.witnessName ?? "clinic staff"}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="patient-plan-approval" aria-labelledby="plan-approval-title">
        <h3 id="plan-approval-title">Treatment-plan review</h3>
        <p className="patient-workspace-note">
          Approval records preserve the exact plan version and amount reviewed. Signature evidence is recorded by clinic staff.
        </p>
        {awaitingApproval.length > 0 && (canWritePlans || isVisitor) ? (
          <form action={approvalAction} className="m-form patient-workspace-form">
            <input type="hidden" name="patientId" value={patientId} />
            <fieldset disabled={!canWritePlans} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "contents" }}>
            <div className="m-grid">
              <label className="m-field m-span">
                Plan awaiting approval
                <select name="planId" required defaultValue="">
                  <option value="" disabled>Choose a draft or presented plan</option>
                  {awaitingApproval.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.planNo} · {plan.status} · {plan.totalAmount}
                    </option>
                  ))}
                </select>
              </label>
              {signerFields("I confirm that this signer reviewed the selected plan version and the signature evidence was checked.")}
            </div>
            {canWritePlans && <Feedback state={approvalState} />}
            <div className="m-actions">
              <button className="button button-primary" disabled={!canWritePlans || approvalPending} title={!canWritePlans ? "Read-only access" : undefined}>
                {approvalPending ? "Saving…" : "Record plan approval"}
              </button>
            </div>
            </fieldset>
          </form>
        ) : awaitingApproval.length === 0 ? (
          <p className="m-empty">No draft or presented treatment plans are awaiting approval.</p>
        ) : awaitingApproval.length > 0 ? (
          <p className="patient-workspace-readonly">Plan approval entry is limited to clinical staff.</p>
        ) : null}
        {approvals.length > 0 && (
          <ol className="patient-record-list">
            {approvals.map((approval) => (
              <li key={approval.id}>
                <div className="patient-record-meta">
                  <strong>{approval.planNo} · accepted version {approval.version}</strong>
                  <time dateTime={approval.signedAt.toISOString()}>{approval.signedAt.toLocaleString()}</time>
                </div>
                <p>
                  {approval.signerName}
                  {approval.signerType === "guardian" ? ` (${approval.signerRelationship})` : " (patient)"}
                </p>
                <span className="patient-record-tag">Recorded by {approval.witnessName ?? "clinic staff"}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
