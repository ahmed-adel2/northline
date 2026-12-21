"use server";

import { and, eq, gte, inArray, isNotNull, lt, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  appointments,
  doctorMonthlySalaries,
  getDb,
  insuranceClaims,
  insuranceReimbursements,
  invoices,
  staffMembers,
} from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { str, opt } from "@/lib/form";

const lines = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string"
    ? value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    : [];
};

export async function createStaffMember(formData: FormData) {
  const s = await requirePerm("staff:write");
  const fullName = str(formData, "fullName");
  const requestedRole = str(formData, "roleType");
  if (requestedRole !== "doctor" && requestedRole !== "support" && requestedRole !== "visitor") {
    throw new Error("Choose a valid application role.");
  }
  const roleType = requestedRole;
  const specialty = opt(formData, "specialty");
  const supportRole = opt(formData, "supportRole");
  const email = opt(formData, "email");
  const phone = opt(formData, "phone");
  const commissionRate = opt(formData, "commissionRate") || "0";

  const db = getDb();
  const [created] = await db
    .insert(staffMembers)
    .values({
      fullName,
      role: roleType === "doctor" ? "dentist" : roleType === "visitor" ? "visitor" : "receptionist",
      specialty: roleType === "doctor" ? specialty : roleType === "visitor" ? null : (supportRole || "Support Staff"),
      publicTitle: roleType === "doctor" ? opt(formData, "publicTitle") : null,
      experience: roleType === "doctor" ? opt(formData, "experience") : null,
      availability: roleType === "doctor" ? opt(formData, "availability") : null,
      languages: roleType === "doctor" ? lines(formData, "languages") : [],
      qualifications: roleType === "doctor" ? lines(formData, "qualifications") : [],
      bio: roleType === "doctor" ? opt(formData, "bio") : null,
      philosophy: roleType === "doctor" ? opt(formData, "philosophy") : null,
      email,
      phone,
      commissionRate: roleType === "doctor" ? commissionRate : "0",
      active: true,
      color: "#087f80",
    })
    .returning();

  await logAudit(s, { action: "create", entity: "staff_member", entityId: created.id, after: created });
  revalidatePath("/staff");
  revalidatePath("/team");
  return { ok: true, data: created };
}

export async function updateStaffProfile(id: string, formData: FormData) {
  const s = await requirePerm("staff:write");
  const db = getDb();
  const [before] = await db.select().from(staffMembers).where(eq(staffMembers.id, id)).limit(1);

  if (!before) {
    throw new Error("Staff member not found.");
  }

  const requestedRole = str(formData, "roleType");
  if (requestedRole !== "doctor" && requestedRole !== "support" && requestedRole !== "visitor") {
    throw new Error("Choose a valid application role.");
  }
  const role = requestedRole === "doctor"
    ? before.role === "owner" ? "owner" : "dentist"
    : requestedRole === "visitor" ? "visitor" : "receptionist";
  const isDoctor = requestedRole === "doctor";

  const [updated] = await db
    .update(staffMembers)
    .set(
      requestedRole === "visitor"
        ? {
            role,
            fullName: str(formData, "fullName"),
            email: opt(formData, "email"),
            phone: opt(formData, "phone"),
            updatedAt: new Date(),
          }
        : isDoctor
        ? {
            role,
            fullName: str(formData, "fullName"),
            specialty: opt(formData, "specialty"),
            publicTitle: opt(formData, "publicTitle"),
            experience: opt(formData, "experience"),
            availability: opt(formData, "availability"),
            languages: lines(formData, "languages"),
            qualifications: lines(formData, "qualifications"),
            bio: opt(formData, "bio"),
            philosophy: opt(formData, "philosophy"),
            email: opt(formData, "email"),
            phone: opt(formData, "phone"),
            updatedAt: new Date(),
          }
        : {
            role,
            fullName: str(formData, "fullName"),
            specialty: opt(formData, "supportRole") || opt(formData, "specialty") || "Support Staff",
            email: opt(formData, "email"),
            phone: opt(formData, "phone"),
            updatedAt: new Date(),
          }
    )
    .where(eq(staffMembers.id, id))
    .returning();

  if (!updated) {
    throw new Error("Staff profile could not be updated.");
  }

  await logAudit(s, {
    action: "update",
    entity: "staff_member",
    entityId: id,
    before,
    after: updated,
  });
  revalidatePath("/staff");
  revalidatePath("/team");
  return { ok: true, data: updated };
}

export async function toggleStaffStatus(id: string, currentActive: boolean) {
  const s = await requirePerm("staff:write");
  const db = getDb();
  const nextActive = !currentActive;

  const [updated] = await db
    .update(staffMembers)
    .set({
      active: nextActive,
      updatedAt: new Date(),
    })
    .where(eq(staffMembers.id, id))
    .returning();

  await logAudit(s, {
    action: nextActive ? "activate" : "deactivate",
    entity: "staff_member",
    entityId: id,
    before: { active: currentActive },
    after: { active: nextActive },
  });

  revalidatePath("/staff");
  revalidatePath("/team");
  return { ok: true, data: updated };
}

function getMonthBounds(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new Error("Invalid month format. Expected YYYY-MM.");
  }
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const mon = Number(monthStr);
  if (mon < 1 || mon > 12) {
    throw new Error("Invalid month value.");
  }
  const startDate = `${yearStr}-${monthStr}-01`;
  const nextYear = mon === 12 ? year + 1 : year;
  const nextMonth = mon === 12 ? 1 : mon + 1;
  const nextMonthStart = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { startDate, nextMonthStart };
}

export async function getMonthlyDoctorSalaries(month: string) {
  await requirePerm("staff:read");
  getMonthBounds(month);
  const db = getDb();
  const rows = await db
    .select()
    .from(doctorMonthlySalaries)
    .where(eq(doctorMonthlySalaries.month, month));
  return { ok: true, data: rows };
}

export async function calculateMonthlyDoctorSalaries(month: string) {
  const s = await requirePerm("staff:write");
  const { startDate, nextMonthStart } = getMonthBounds(month);
  const db = getDb();

  const doctors = await db
    .select()
    .from(staffMembers)
    .where(inArray(staffMembers.role, ["dentist", "owner"]));

  const [revenueRows, insuranceRows, appointmentRows] = await Promise.all([
    db
      .select({
        doctorId: invoices.doctorId,
        grossRevenue: sql<string>`COALESCE(SUM(LEAST(GREATEST(${invoices.paid}, 0), GREATEST(${invoices.total}, 0))), 0)::numeric(12,2)::text`,
      })
      .from(invoices)
      .where(
        and(
          notInArray(invoices.status, ["draft", "voided"]),
          gte(invoices.issueDate, startDate),
          lt(invoices.issueDate, nextMonthStart),
          isNotNull(invoices.doctorId),
        )
      )
      .groupBy(invoices.doctorId),
    db
      .select({
        doctorId: insuranceClaims.doctorId,
        reimbursed: sql<string>`COALESCE(SUM(${insuranceReimbursements.amount}), 0)::numeric(12,2)::text`,
      })
      .from(insuranceReimbursements)
      .innerJoin(insuranceClaims, eq(insuranceReimbursements.claimId, insuranceClaims.id))
      .where(
        and(
          notInArray(insuranceClaims.status, ["draft", "rejected"]),
          gte(insuranceReimbursements.paidDate, startDate),
          lt(insuranceReimbursements.paidDate, nextMonthStart),
          isNotNull(insuranceClaims.doctorId),
        )
      )
      .groupBy(insuranceClaims.doctorId),
    db
      .select({
        doctorId: appointments.doctorId,
        appointmentsCount: sql<number>`COUNT(*)::int`,
      })
      .from(appointments)
      .where(
        and(
          eq(appointments.status, "completed"),
          gte(appointments.apptDate, startDate),
          lt(appointments.apptDate, nextMonthStart),
          isNotNull(appointments.doctorId),
        )
      )
      .groupBy(appointments.doctorId),
  ]);

  const revenueByDoctor = new Map(
    revenueRows
      .filter((r) => r.doctorId !== null)
      .map((r) => [r.doctorId as string, Number(r.grossRevenue ?? 0)])
  );
  const insuranceByDoctor = new Map(
    insuranceRows
      .filter((r) => r.doctorId !== null)
      .map((r) => [r.doctorId as string, Number(r.reimbursed ?? 0)])
  );
  const appointmentsByDoctor = new Map(
    appointmentRows
      .filter((r) => r.doctorId !== null)
      .map((r) => [r.doctorId as string, r])
  );

  const now = new Date();
  const savedRows = [];

  for (const doc of doctors) {
    const invoicePaid = revenueByDoctor.get(doc.id) ?? 0;
    const insuranceReceived = insuranceByDoctor.get(doc.id) ?? 0;
    const grossRevenueNum = invoicePaid + insuranceReceived;
    const commissionRateNum = Number(doc.commissionRate ?? 0);
    const salaryAmount = ((grossRevenueNum * commissionRateNum) / 100).toFixed(2);
    const grossRevenue = grossRevenueNum.toFixed(2);
    const commissionRate = commissionRateNum.toFixed(2);
    const appointmentsCount = appointmentsByDoctor.get(doc.id)?.appointmentsCount ?? 0;

    const [saved] = await db
      .insert(doctorMonthlySalaries)
      .values({
        doctorId: doc.id,
        month,
        grossRevenue,
        commissionRate,
        salaryAmount,
        appointmentsCount,
        calculatedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [doctorMonthlySalaries.doctorId, doctorMonthlySalaries.month],
        set: {
          grossRevenue,
          commissionRate,
          salaryAmount,
          appointmentsCount,
          calculatedAt: now,
          updatedAt: now,
        },
      })
      .returning();

    savedRows.push(saved);
  }

  await logAudit(s, {
    action: "calculate_monthly_salaries",
    entity: "doctor_monthly_salaries",
    entityId: month,
    after: { month, count: savedRows.length },
  });

  revalidatePath("/staff");
  return { ok: true, data: savedRows };
}
