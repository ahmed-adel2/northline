"use server";

import { and, desc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  appointments,
  clinicalNotes,
  consentTemplates,
  getDb,
  patientConsents,
  patients,
  toothFindingHistory,
  toothFindings,
  treatmentPlanApprovals,
  treatmentPlans,
} from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { FormState, opt, str } from "@/lib/form";
import { patientCode, todayISO } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOOTH_NUMBERS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28,
  31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48,
]);
const TOOTH_STATUSES = new Set(["healthy", "filled", "missing", "crown", "rct", "implant", "decay"]);

function hasReviewablePlanItems(items: unknown): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.every((item: unknown) => {
    if (typeof item !== "object" || item === null) return false;
    if (!("procedure" in item) || typeof item.procedure !== "string" || !item.procedure.trim()) return false;
    if (!("quantity" in item) || typeof item.quantity !== "number" || !Number.isSafeInteger(item.quantity) || item.quantity < 1) return false;
    if (!("unitPrice" in item) || typeof item.unitPrice !== "number" || !Number.isFinite(item.unitPrice) || item.unitPrice < 0) return false;
    return "status" in item && ["pending", "in-progress", "completed"].includes(String(item.status));
  });
}

export async function saveToothCondition(
  patientId: string,
  tooth: number,
  status: string,
  notes?: string,
) {
  const session = await requirePerm("clinical:write");
  const staffId = session.staffId;
  if (!staffId) return { ok: false, error: "Your staff profile is not linked." };
  if (!UUID.test(patientId)) return { ok: false, error: "Select a valid patient." };
  if (!TOOTH_NUMBERS.has(tooth)) return { ok: false, error: "Select a valid adult FDI tooth number." };
  if (!TOOTH_STATUSES.has(status)) return { ok: false, error: "Select a valid tooth condition." };
  if (notes && notes.length > 2000) return { ok: false, error: "Tooth notes must be 2,000 characters or fewer." };

  const db = getDb();
  const [patient] = await db.select({ id: patients.id, patientNo: patients.patientNo })
    .from(patients).where(and(eq(patients.id, patientId), isNull(patients.archivedAt))).limit(1);
  if (!patient) return { ok: false, error: "Patient not found or archived." };

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(toothFindings)
      .where(and(eq(toothFindings.patientId, patient.id), eq(toothFindings.tooth, tooth)))
      .limit(1);
    if (existing?.status === status && (!notes?.trim() || notes.trim() === existing.notes)) {
      return { finding: existing, previousStatus: existing.status, changed: false };
    }
    const [finding] = existing
      ? await tx.update(toothFindings)
        .set({ status, notes: notes?.trim() || existing.notes, updatedAt: new Date() })
        .where(eq(toothFindings.id, existing.id))
        .returning()
      : await tx.insert(toothFindings)
        .values({ patientId: patient.id, tooth, status, notes: notes?.trim() || null })
        .returning();

    await tx.insert(toothFindingHistory).values({
      patientId: patient.id,
      tooth,
      previousStatus: existing?.status ?? null,
      status,
      notes: notes?.trim() || null,
      changedBy: staffId,
    });
    return { finding, previousStatus: existing?.status ?? null, changed: true };
  });

  if (!result.changed) return { ok: true, data: result.finding };
  await logAudit(session, {
    action: result.previousStatus ? "update_tooth_status" : "create_tooth_finding",
    entity: "tooth_finding",
    entityId: result.finding.id,
    before: { tooth, status: result.previousStatus },
    after: { tooth, status },
  });

  const code = patientCode(patient.patientNo);
  revalidatePath("/clinical");
  revalidatePath(`/patients/${code}`);
  return { ok: true, data: result.finding };
}

export async function createClinicalNote(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("clinical:write");
  const staffId = session.staffId;
  if (!staffId) return { ok: false, error: "Your staff profile is not linked." };

  const patientId = str(formData, "patientId");
  const appointmentId = opt(formData, "appointmentId");
  const noteType = str(formData, "noteType");
  const toothValue = opt(formData, "tooth");
  const body = str(formData, "body");
  const tooth = toothValue ? Number(toothValue) : null;

  if (!UUID.test(patientId)) return { ok: false, error: "Select a valid patient." };
  if (!["consultation", "procedure", "follow-up"].includes(noteType)) {
    return { ok: false, error: "Choose a valid note type." };
  }
  if (body.length < 3 || body.length > 10000) {
    return { ok: false, error: "Enter a clinical note between 3 and 10,000 characters." };
  }
  if (appointmentId && !UUID.test(appointmentId)) return { ok: false, error: "Choose a valid appointment." };
  if (tooth !== null && !TOOTH_NUMBERS.has(tooth)) return { ok: false, error: "Choose a valid adult FDI tooth number." };

  const db = getDb();
  const [patient] = await db.select({ id: patients.id, patientNo: patients.patientNo })
    .from(patients).where(and(eq(patients.id, patientId), isNull(patients.archivedAt))).limit(1);
  if (!patient) return { ok: false, error: "Patient not found or archived." };

  if (appointmentId) {
    const [appointment] = await db.select({ id: appointments.id }).from(appointments)
      .where(and(eq(appointments.id, appointmentId), eq(appointments.patientId, patient.id))).limit(1);
    if (!appointment) return { ok: false, error: "That appointment does not belong to this patient." };
  }

  const [note] = await db.insert(clinicalNotes).values({
    patientId: patient.id,
    appointmentId,
    authorId: staffId,
    noteType,
    tooth,
    body,
  }).returning();

  await logAudit(session, {
    action: "create",
    entity: "clinical_note",
    entityId: note.id,
    after: { patientId: patient.id, noteType, appointmentId, tooth },
  });
  revalidatePath(`/patients/${patientCode(patient.patientNo)}`);
  return { ok: true };
}

export async function deleteClinicalNote(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("clinical:write");
  const patientId = str(formData, "patientId");
  const noteId = str(formData, "noteId");

  if (!UUID.test(patientId) || !UUID.test(noteId)) {
    return { ok: false, error: "Select a valid clinical note." };
  }

  const db = getDb();
  const [record] = await db
    .select({ note: clinicalNotes, patientNo: patients.patientNo })
    .from(clinicalNotes)
    .innerJoin(patients, eq(clinicalNotes.patientId, patients.id))
    .where(and(eq(clinicalNotes.id, noteId), eq(clinicalNotes.patientId, patientId)))
    .limit(1);
  if (!record) return { ok: false, error: "Clinical note not found. Refresh the patient record and try again." };

  const [deleted] = await db.delete(clinicalNotes)
    .where(and(eq(clinicalNotes.id, noteId), eq(clinicalNotes.patientId, patientId)))
    .returning();
  if (!deleted) return { ok: false, error: "Clinical note was already deleted. Refresh the patient record." };

  await logAudit(session, {
    action: "delete",
    entity: "clinical_note",
    entityId: deleted.id,
    before: {
      patientId: deleted.patientId,
      noteType: deleted.noteType,
      appointmentId: deleted.appointmentId,
      tooth: deleted.tooth,
    },
  });
  revalidatePath(`/patients/${patientCode(record.patientNo)}`);
  return { ok: true };
}

export async function createConsentTemplate(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("clinical:write");
  const staffId = session.staffId;
  if (!staffId) return { ok: false, error: "Your staff profile is not linked." };

  const title = str(formData, "title");
  const body = str(formData, "body");
  const patientId = str(formData, "patientId");
  const baseTemplateId = opt(formData, "baseTemplateId");
  if (!UUID.test(patientId)) return { ok: false, error: "Select a valid patient." };
  if (title.length < 3 || title.length > 160) return { ok: false, error: "Enter a template title between 3 and 160 characters." };
  if (body.length < 20 || body.length > 15000) return { ok: false, error: "Enter the clinic-approved template text (20–15,000 characters)." };
  if (baseTemplateId && !UUID.test(baseTemplateId)) return { ok: false, error: "Choose a valid template version." };

  const db = getDb();
  const [patient] = await db.select({ id: patients.id, patientNo: patients.patientNo })
    .from(patients).where(and(eq(patients.id, patientId), isNull(patients.archivedAt))).limit(1);
  if (!patient) return { ok: false, error: "Patient not found or archived." };

  const created = await db.transaction(async (tx) => {
    if (!baseTemplateId) {
      const [template] = await tx.insert(consentTemplates).values({
        title,
        body,
        createdBy: staffId,
      }).returning();
      return template;
    }

    const [base] = await tx.select().from(consentTemplates)
      .where(eq(consentTemplates.id, baseTemplateId)).for("update").limit(1);
    if (!base || !base.isActive) return null;

    const [latest] = await tx.select().from(consentTemplates)
      .where(eq(consentTemplates.familyId, base.familyId))
      .orderBy(desc(consentTemplates.version)).limit(1);
    if (!latest || latest.id !== base.id) return null;

    await tx.update(consentTemplates).set({ isActive: false, updatedAt: new Date() })
      .where(eq(consentTemplates.id, base.id));
    const [template] = await tx.insert(consentTemplates).values({
      familyId: base.familyId,
      version: base.version + 1,
      title,
      body,
      createdBy: staffId,
    }).returning();
    return template;
  });

  if (!created) return { ok: false, error: "This template has a newer version. Refresh and try again." };
  await logAudit(session, {
    action: "create",
    entity: "consent_template",
    entityId: created.id,
    after: { familyId: created.familyId, version: created.version },
  });
  revalidatePath(`/patients/${patientCode(patient.patientNo)}`);
  return { ok: true };
}

export async function recordPatientConsent(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("clinical:write");
  const staffId = session.staffId;
  if (!staffId) return { ok: false, error: "Your staff profile is not linked." };

  const patientId = str(formData, "patientId");
  const templateId = str(formData, "templateId");
  const signerName = str(formData, "signerName");
  const signerType = str(formData, "signerType");
  const signerRelationship = opt(formData, "signerRelationship");
  const evidenceMethod = str(formData, "evidenceMethod");
  if (!UUID.test(patientId) || !UUID.test(templateId)) return { ok: false, error: "Select a valid patient and consent template." };
  if (signerName.length < 2 || signerName.length > 160) return { ok: false, error: "Enter the signer’s full name." };
  if (!["patient", "guardian"].includes(signerType)) return { ok: false, error: "Choose whether the signer is the patient or guardian." };
  if (signerType === "guardian" && (!signerRelationship || signerRelationship.length > 120)) {
    return { ok: false, error: "Enter the guardian’s relationship to the patient." };
  }
  if (!["paper", "in-person-witnessed"].includes(evidenceMethod)) return { ok: false, error: "Choose how the signature was witnessed." };
  if (formData.get("attested") !== "yes") return { ok: false, error: "Confirm that the clinic has obtained and checked the signature." };

  const db = getDb();
  const [patient] = await db.select({ id: patients.id, patientNo: patients.patientNo })
    .from(patients).where(and(eq(patients.id, patientId), isNull(patients.archivedAt))).limit(1);
  const [template] = await db.select().from(consentTemplates)
    .where(and(eq(consentTemplates.id, templateId), eq(consentTemplates.isActive, true))).limit(1);
  if (!patient || !template) return { ok: false, error: "The patient or active consent template could not be found." };

  const [consent] = await db.insert(patientConsents).values({
    patientId: patient.id,
    templateId: template.id,
    templateVersion: template.version,
    titleSnapshot: template.title,
    bodySnapshot: template.body,
    signerName,
    signerType,
    signerRelationship: signerType === "guardian" ? signerRelationship : null,
    evidenceMethod,
    witnessedBy: staffId,
  }).returning({ id: patientConsents.id });

  await logAudit(session, {
    action: "record",
    entity: "patient_consent",
    entityId: consent.id,
    after: { patientId: patient.id, templateId: template.id, templateVersion: template.version },
  });
  revalidatePath(`/patients/${patientCode(patient.patientNo)}`);
  return { ok: true };
}

export async function recordTreatmentPlanApproval(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePerm("treatment_plans:write");
  const staffId = session.staffId;
  if (!staffId) return { ok: false, error: "Your staff profile is not linked." };

  const patientId = str(formData, "patientId");
  const planId = str(formData, "planId");
  const signerName = str(formData, "signerName");
  const signerType = str(formData, "signerType");
  const signerRelationship = opt(formData, "signerRelationship");
  if (!UUID.test(patientId) || !UUID.test(planId)) return { ok: false, error: "Choose a valid treatment plan." };
  if (signerName.length < 2 || signerName.length > 160) return { ok: false, error: "Enter the signer’s full name." };
  if (!["patient", "guardian"].includes(signerType)) return { ok: false, error: "Choose whether the signer is the patient or guardian." };
  if (signerType === "guardian" && (!signerRelationship || signerRelationship.length > 120)) {
    return { ok: false, error: "Enter the guardian’s relationship to the patient." };
  }
  if (formData.get("attested") !== "yes") return { ok: false, error: "Confirm that the plan version and signature evidence were checked." };

  const db = getDb();
  const [patient] = await db.select({ id: patients.id, patientNo: patients.patientNo })
    .from(patients).where(and(eq(patients.id, patientId), isNull(patients.archivedAt))).limit(1);
  if (!patient) return { ok: false, error: "Patient not found or archived." };

  const saved = await db.transaction(async (tx) => {
    const [plan] = await tx.select().from(treatmentPlans)
      .where(and(eq(treatmentPlans.id, planId), eq(treatmentPlans.patientId, patient.id)))
      .for("update").limit(1);
    const totalAmount = Number(plan?.totalAmount);
    if (
      !plan ||
      !["draft", "presented"].includes(plan.status) ||
      !Number.isFinite(totalAmount) ||
      totalAmount <= 0 ||
      !hasReviewablePlanItems(plan.items)
    ) return null;

    const [latestApproval] = await tx.select({ version: treatmentPlanApprovals.version })
      .from(treatmentPlanApprovals)
      .where(eq(treatmentPlanApprovals.planId, plan.id))
      .orderBy(desc(treatmentPlanApprovals.version))
      .limit(1);
    const version = (latestApproval?.version ?? 0) + 1;
    const [approval] = await tx.insert(treatmentPlanApprovals).values({
      planId: plan.id,
      patientId: patient.id,
      version,
      planSnapshot: {
        planNo: plan.planNo,
        items: plan.items,
        totalAmount: plan.totalAmount,
        notes: plan.notes,
      },
      totalAmount: plan.totalAmount,
      signerName,
      signerType,
      signerRelationship: signerType === "guardian" ? signerRelationship : null,
      witnessedBy: staffId,
    }).returning({ id: treatmentPlanApprovals.id, version: treatmentPlanApprovals.version });

    await tx.update(treatmentPlans).set({
      status: "approved",
      approvedDate: todayISO(),
      updatedAt: new Date(),
    }).where(eq(treatmentPlans.id, plan.id));
    return { approval, plan };
  });

  if (!saved) return { ok: false, error: "This plan is not awaiting patient approval. Refresh the patient record." };
  await logAudit(session, {
    action: "patient_approval",
    entity: "treatment_plan",
    entityId: saved.plan.id,
    after: { approvalId: saved.approval.id, version: saved.approval.version },
  });
  revalidatePath(`/patients/${patientCode(patient.patientNo)}`);
  revalidatePath("/treatment-plans");
  return { ok: true };
}
