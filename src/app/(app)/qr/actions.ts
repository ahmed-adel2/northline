"use server";

import { and, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, patientArrivals, patients } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { normalizeLocalPhone } from "@/lib/format";

export async function addArrivalAsPatient(arrivalId: string) {
  const s = await requirePerm("patients:write");
  const db = getDb();

  const [arrival] = await db
    .select()
    .from(patientArrivals)
    .where(eq(patientArrivals.id, arrivalId))
    .limit(1);

  if (!arrival) {
    return { ok: false, error: "Arrival record not found." };
  }

  // Check if a matching patient already exists in Supabase
  const normalizedPhone = arrival.phone ? normalizeLocalPhone(arrival.phone) : "";
  const normalizedUsernamePhone =
    arrival.username && /^\+?[\d\s().-]+$/.test(arrival.username.trim())
      ? normalizeLocalPhone(arrival.username)
      : "";
  const phoneExpr = sql`CASE
    WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '00201%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) >= 13
      THEN '0' || substring(regexp_replace(${patients.phone}, '[^0-9]', '', 'g') from 5)
    WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '201%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) = 12
      THEN '0' || substring(regexp_replace(${patients.phone}, '[^0-9]', '', 'g') from 3)
    WHEN regexp_replace(${patients.phone}, '[^0-9]', '', 'g') LIKE '1%' AND length(regexp_replace(${patients.phone}, '[^0-9]', '', 'g')) = 10
      THEN '0' || regexp_replace(${patients.phone}, '[^0-9]', '', 'g')
    ELSE regexp_replace(${patients.phone}, '[^0-9]', '', 'g')
  END`;
  const matchConditions = [
    arrival.email ? ilike(patients.email, arrival.email.trim()) : undefined,
    normalizedPhone.length >= 7 ? sql`${phoneExpr} = ${normalizedPhone}` : undefined,
    normalizedUsernamePhone.length >= 7 ? sql`${phoneExpr} = ${normalizedUsernamePhone}` : undefined,
  ].filter(Boolean);

  if (matchConditions.length > 0) {
    const [existing] = await db
      .select()
      .from(patients)
      .where(and(isNull(patients.archivedAt), or(...matchConditions)))
      .limit(1);

    if (existing) {
      await db
        .update(patientArrivals)
        .set({ patientId: existing.id, updatedAt: new Date() })
        .where(eq(patientArrivals.id, arrival.id));
      revalidatePath("/qr");
      return { ok: true, linked: true, patientId: existing.id };
    }
  }

  const candidatePhone =
    (normalizedPhone.length >= 7 ? normalizedPhone : null) ||
    (normalizedUsernamePhone.length >= 7 ? normalizedUsernamePhone : null);

  if (!candidatePhone) {
    return { ok: false, needsPhone: true };
  }

  const [created] = await db
    .insert(patients)
    .values({
      fullName: arrival.memberName,
      email: arrival.email,
      phone: candidatePhone,
      status: "active",
    })
    .returning();

  await db
    .update(patientArrivals)
    .set({ patientId: created.id, updatedAt: new Date() })
    .where(eq(patientArrivals.id, arrival.id));

  await logAudit(s, {
    action: "create",
    entity: "patient",
    entityId: created.id,
    after: created,
  });

  revalidatePath("/qr");
  revalidatePath("/patients");
  return { ok: true, patientId: created.id };
}
