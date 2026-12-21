import { and, desc, eq, gte, ilike, isNull, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { appointments, getDb, invoices, patients } from "@/db";
import { getSession } from "@/lib/auth";
import { fmtDate, fmtMoney, fmtTime, normalizeLocalPhone, patientCode, todayISO } from "@/lib/format";

export async function GET(request: Request) {
  await getSession();
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ patients: [], appointments: [], invoices: [] });
  }

  const db = getDb();
  const pattern = `%${q}%`;
  const normalizedPhone = normalizeLocalPhone(q);
  const phonePattern = normalizedPhone.length >= 3 ? `%${normalizedPhone}%` : null;
  const today = todayISO();

  const [patientRows, appointmentRows, invoiceRows] = await Promise.all([
    db.select({
      patientNo: patients.patientNo,
      fullName: patients.fullName,
      phone: patients.phone,
      status: patients.status,
    })
      .from(patients)
      .where(and(
        isNull(patients.archivedAt),
        or(
          ilike(patients.fullName, pattern),
          ilike(patients.email, pattern),
          ilike(patients.phone, pattern),
          phonePattern ? sql`regexp_replace(${patients.phone}, '[^0-9]', '', 'g') ilike ${phonePattern}` : undefined,
          sql`('P-' || lpad(${patients.patientNo}::text, 3, '0')) ilike ${pattern}`,
        ),
      ))
      .orderBy(desc(patients.updatedAt))
      .limit(5),
    db.select({
      id: appointments.id,
      apptDate: appointments.apptDate,
      startTime: appointments.startTime,
      procedure: appointments.procedure,
      status: appointments.status,
      patientName: patients.fullName,
    })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(and(
        gte(appointments.apptDate, today),
        or(
          ilike(patients.fullName, pattern),
          ilike(appointments.procedure, pattern),
        ),
      ))
      .orderBy(appointments.apptDate, appointments.startTime)
      .limit(5),
    db.select({
      id: invoices.id,
      invoiceNo: invoices.invoiceNo,
      patientName: invoices.patientName,
      total: invoices.total,
      status: invoices.status,
    })
      .from(invoices)
      .where(or(
        ilike(invoices.invoiceNo, pattern),
        ilike(invoices.patientName, pattern),
      ))
      .orderBy(desc(invoices.createdAt))
      .limit(5),
  ]);

  return NextResponse.json({
    patients: patientRows.map((p) => ({
      href: `/patients/${patientCode(p.patientNo)}`,
      label: `${p.fullName} (${patientCode(p.patientNo)})`,
      meta: `${p.phone} · ${p.status}`,
    })),
    appointments: appointmentRows.map((a) => ({
      href: `/calendar?d=${a.apptDate}`,
      label: `${a.patientName} — ${a.procedure}`,
      meta: `${fmtDate(a.apptDate)} · ${fmtTime(a.startTime)} · ${a.status}`,
    })),
    invoices: invoiceRows.map((inv) => ({
      href: `/invoices`,
      label: `${inv.invoiceNo} — ${inv.patientName}`,
      meta: `${fmtMoney(inv.total)} · ${inv.status}`,
    })),
  });
}
