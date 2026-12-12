import { and, desc, isNull, eq } from "drizzle-orm";
import { requirePerm } from "@/lib/auth";
import { getDb, treatmentPlans, patients, staffMembers } from "@/db";
import { TreatmentPlansClient } from "./treatment-plans-client";

export const metadata = { title: "Treatment Plans — Northline Dental Clinic" };

export default async function TreatmentPlansPage() {
  await requirePerm("treatment_plans:write");
  const db = getDb();

  const [plansRows, patientsRows, doctorsRows] = await Promise.all([
    db.select().from(treatmentPlans).orderBy(desc(treatmentPlans.createdAt)),
    db
      .select({
        id: patients.id,
        name: patients.fullName,
        patientNo: patients.patientNo,
        phone: patients.phone,
      })
      .from(patients)
      .where(isNull(patients.archivedAt))
      .orderBy(patients.fullName),
    db
      .select({ id: staffMembers.id, name: staffMembers.fullName })
      .from(staffMembers)
      .where(and(eq(staffMembers.active, true), eq(staffMembers.role, "dentist"))),
  ]);

  return (
    <TreatmentPlansClient
      initialPlans={plansRows}
      patients={patientsRows}
      doctors={doctorsRows}
    />
  );
}
