import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import { requireViewAccess } from "@/lib/auth";
import { clinicDateKey, todayISO } from "@/lib/format";

const FILTERS = ["all", "active", "overdue", "inactive"] as const;

function csvCell(value: string | number | null) {
  const text = String(value ?? "");
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const session = await requireViewAccess("patients:write");
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim();
  const requestedStatus = params.get("s") ?? "all";
  if (!FILTERS.includes(requestedStatus as (typeof FILTERS)[number])) {
    return new Response("Choose a valid patient status filter.", { status: 400 });
  }
  const status = requestedStatus;
  const phoneDigits = /^[+\d\s()./-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const normalizedPhoneMatch = phoneDigits
    ? sql`regexp_replace(${patients.phone}, '[^0-9]', '', 'g') ilike ${`%${phoneDigits}%`}`
    : undefined;
  const where = and(
    isNull(patients.archivedAt),
    status !== "all"
      ? eq(patients.status, status as "active" | "overdue" | "inactive")
      : undefined,
    query
      ? or(
          ilike(patients.fullName, `%${query}%`),
          ilike(patients.email, `%${query}%`),
          ilike(patients.phone, `%${query}%`),
          normalizedPhoneMatch,
          ilike(patients.nationalId, `%${query}%`),
          sql`('P-' || lpad(${patients.patientNo}::text, 3, '0')) ilike ${`%${query}%`}`,
        )
      : undefined,
  );
  const rows = await getDb()
    .select({
      patientNo: patients.patientNo,
      fullName: patients.fullName,
      phone: patients.phone,
      email: patients.email,
      status: patients.status,
      dob: patients.dob,
      gender: patients.gender,
      bloodType: patients.bloodType,
      createdAt: patients.createdAt,
    })
    .from(patients)
    .where(where)
    .orderBy(desc(patients.createdAt));

  const columns = [
    "Patient code",
    "Full name",
    "Phone",
    "Email",
    "Status",
    "Date of birth",
    "Gender",
    "Blood type",
    "Registered",
  ];
  const csv = [
    columns,
    ...rows.map((row) => [
      `P-${String(row.patientNo).padStart(3, "0")}`,
      row.fullName,
      row.phone,
      row.email,
      row.status,
      row.dob,
      row.gender,
      row.bloodType,
      clinicDateKey(row.createdAt),
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");

  await logAudit(session, {
    action: "export_patient_directory",
    entity: "patient",
    after: { recordCount: rows.length, status, hasSearch: Boolean(query) },
  });

  const filename = `northline-patients-${status}-${todayISO()}.csv`;
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
