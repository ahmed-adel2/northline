import { desc, eq, isNull } from "drizzle-orm";
import { requirePerm } from "@/lib/auth";
import { getDb, insuranceClaims, insuranceReimbursements, patients } from "@/db";
import { InsuranceClient } from "./insurance-client";

export const metadata = { title: "Insurance & Claims — Northline Dental Clinic" };

export default async function InsurancePage() {
  const session = await requirePerm("invoices:write");
  const db = getDb();

  const [claimsRows, patientsRows] = await Promise.all([
    db.select().from(insuranceClaims).orderBy(desc(insuranceClaims.createdAt)),
    db
      .select({ id: patients.id, name: patients.fullName })
      .from(patients)
      .where(isNull(patients.archivedAt))
      .orderBy(patients.fullName),
  ]);
  const reimbursementRows = session.role === "owner"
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
        .limit(100)
    : [];

  return (
    <InsuranceClient
      initialClaims={claimsRows}
      patients={patientsRows}
      initialReimbursements={reimbursementRows}
      canManageReimbursements={session.role === "owner"}
    />
  );
}
