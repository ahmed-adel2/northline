import { asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { can, requireViewAccess } from "@/lib/auth";
import { getDb, insuranceClaims, insuranceReimbursements, invoices, patients, staffMembers } from "@/db";
import { InsuranceClient } from "./insurance-client";

export const metadata = { title: "Insurance & Claims — Northline Dental Clinic" };

export default async function InsurancePage() {
  const session = await requireViewAccess("invoices:write");
  const db = getDb();

  const [claimsRows, patientsRows, doctorsRows, invoiceDoctorRows] = await Promise.all([
    db.select().from(insuranceClaims).orderBy(desc(insuranceClaims.createdAt)),
    db
      .select({ id: patients.id, name: patients.fullName })
      .from(patients)
      .where(isNull(patients.archivedAt))
      .orderBy(patients.fullName),
    db
      .select({
        id: staffMembers.id,
        name: staffMembers.fullName,
        commissionRate: staffMembers.commissionRate,
        active: staffMembers.active,
      })
      .from(staffMembers)
      .where(inArray(staffMembers.role, ["dentist", "owner"]))
      .orderBy(asc(staffMembers.fullName)),
    db
      .select({
        id: invoices.id,
        invoiceNo: invoices.invoiceNo,
        doctorName: staffMembers.fullName,
        commissionRate: staffMembers.commissionRate,
      })
      .from(invoices)
      .leftJoin(staffMembers, eq(invoices.doctorId, staffMembers.id)),
  ]);
  const invoiceDoctors: Record<string, { doctorName: string; commissionRate: number }> = {};
  for (const row of invoiceDoctorRows) {
    if (!row.doctorName) continue;
    const entry = { doctorName: row.doctorName, commissionRate: Number(row.commissionRate ?? 0) };
    invoiceDoctors[row.id.toLowerCase()] = entry;
    invoiceDoctors[row.invoiceNo.toLowerCase()] = entry;
  }
  const canViewReimbursements = session.role === "owner" || session.role === "visitor";
  const reimbursementRows = canViewReimbursements
    ? await db.select({
        id: insuranceReimbursements.id,
        claimId: insuranceReimbursements.claimId,
        claimNo: insuranceClaims.claimNo,
        paidDate: insuranceReimbursements.paidDate,
        amount: insuranceReimbursements.amount,
        reference: insuranceReimbursements.reference,
      })
        .from(insuranceReimbursements)
        .innerJoin(insuranceClaims, eq(insuranceClaims.id, insuranceReimbursements.claimId))
        .orderBy(desc(insuranceReimbursements.paidDate), desc(insuranceReimbursements.createdAt))
    : [];

  return (
    <InsuranceClient
      initialClaims={claimsRows}
      patients={patientsRows}
      doctors={doctorsRows.map((d) => ({
        id: d.id,
        name: d.name,
        commissionRate: Number(d.commissionRate ?? 0),
        active: d.active,
      }))}
      invoiceDoctors={invoiceDoctors}
      initialReimbursements={reimbursementRows}
      canViewReimbursements={canViewReimbursements}
      canManageReimbursements={session.role === "owner"}
      canWrite={can(session.role, "invoices:write")}
    />
  );
}
