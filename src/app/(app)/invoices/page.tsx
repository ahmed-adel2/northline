import { asc, desc, inArray, isNull } from "drizzle-orm";
import { can, requireViewAccess } from "@/lib/auth";
import { clinicSettings, getDb, invoices, patients, staffMembers } from "@/db";
import { InvoicesClient } from "./invoices-client";

export const metadata = { title: "Invoices & Billing — Northline Dental Clinic" };

export default async function InvoicesPage() {
  const session = await requireViewAccess("invoices:write");
  const db = getDb();

  const [invoicesRows, patientsRows, settingsRows, doctorsRows] = await Promise.all([
    db.select().from(invoices).orderBy(desc(invoices.createdAt)),
    db
      .select({ id: patients.id, name: patients.fullName })
      .from(patients)
      .where(isNull(patients.archivedAt))
      .orderBy(patients.fullName),
    db.select({ clinicName: clinicSettings.clinicName }).from(clinicSettings).limit(1),
    db.select({ id: staffMembers.id, name: staffMembers.fullName, active: staffMembers.active })
      .from(staffMembers)
      .where(inArray(staffMembers.role, ["dentist", "owner"]))
      .orderBy(asc(staffMembers.fullName)),
  ]);

  return (
    <InvoicesClient
      initialInvoices={invoicesRows}
      patients={patientsRows}
      doctors={doctorsRows}
      clinicName={settingsRows[0]?.clinicName || "Northline Dental Clinic"}
      canWrite={can(session.role, "invoices:write")}
    />
  );
}
