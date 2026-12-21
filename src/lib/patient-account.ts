import { auth, currentUser } from "@clerk/nextjs/server";
import { and, isNull, or, sql } from "drizzle-orm";
import { cache } from "react";
import { getDb, patients } from "@/db";
import { isNorthlineOrgMember } from "@/lib/auth";
import { normalizeLocalPhone } from "@/lib/format";

function normalizedPhoneSql(column: typeof patients.phone) {
  return sql`CASE
    WHEN regexp_replace(${column}, '[^0-9]', '', 'g') LIKE '00201%' AND length(regexp_replace(${column}, '[^0-9]', '', 'g')) >= 13
      THEN '0' || substring(regexp_replace(${column}, '[^0-9]', '', 'g') from 5)
    WHEN regexp_replace(${column}, '[^0-9]', '', 'g') LIKE '201%' AND length(regexp_replace(${column}, '[^0-9]', '', 'g')) = 12
      THEN '0' || substring(regexp_replace(${column}, '[^0-9]', '', 'g') from 3)
    WHEN regexp_replace(${column}, '[^0-9]', '', 'g') LIKE '2001%' AND length(regexp_replace(${column}, '[^0-9]', '', 'g')) = 13
      THEN substring(regexp_replace(${column}, '[^0-9]', '', 'g') from 3)
    WHEN regexp_replace(${column}, '[^0-9]', '', 'g') LIKE '1%' AND length(regexp_replace(${column}, '[^0-9]', '', 'g')) = 10
      THEN '0' || regexp_replace(${column}, '[^0-9]', '', 'g')
    ELSE regexp_replace(${column}, '[^0-9]', '', 'g')
  END`;
}

export const getCurrentPatientAccount = cache(async () => {
  const { userId, orgId, orgSlug } = await auth();
  if (!userId) {
    return { signedIn: false as const, userId: null, patient: null };
  }
  if (await isNorthlineOrgMember(userId, orgId, orgSlug)) {
    return { signedIn: true as const, userId, patient: null };
  }

  const user = await currentUser();
  if (!user || user.id !== userId) {
    return { signedIn: true as const, userId, patient: null };
  }

  const emails = Array.from(new Set(
    user.emailAddresses
      .filter((address) => address.verification?.status === "verified")
      .map((address) => address.emailAddress.trim().toLowerCase()),
  ));
  const verifiedPhones = Array.from(new Set(
    user.phoneNumbers
      .filter((number) => number.verification?.status === "verified")
      .map((number) => normalizeLocalPhone(number.phoneNumber))
      .filter((number) => number.length >= 7),
  ));
  const primaryEmail = user.primaryEmailAddress?.verification?.status === "verified"
    ? user.primaryEmailAddress.emailAddress.trim().toLowerCase()
    : null;
  const primaryPhone = user.primaryPhoneNumber?.verification?.status === "verified"
    ? normalizeLocalPhone(user.primaryPhoneNumber.phoneNumber)
    : null;

  // Match Clerk username against patients.phone when username is the patient's phone number
  const rawUsername = user.username?.trim() ?? "";
  const usernamePhone = /^\+?[\d\s().-]+$/.test(rawUsername)
    ? normalizeLocalPhone(rawUsername)
    : "";
  const validUsernamePhone = usernamePhone.length >= 7 ? usernamePhone : null;

  const candidateEmails = Array.from(new Set([
    ...(primaryEmail ? [primaryEmail] : []),
    ...emails,
  ]));
  const candidatePhones = Array.from(new Set([
    ...(primaryPhone && primaryPhone.length >= 7 ? [primaryPhone] : []),
    ...(validUsernamePhone ? [validUsernamePhone] : []),
    ...verifiedPhones,
  ]));

  const phoneExpr = normalizedPhoneSql(patients.phone);
  const whereClauses = [
    ...candidateEmails.map((email) => sql`lower(trim(${patients.email})) = ${email}`),
    ...candidatePhones.map((phone) => sql`${phoneExpr} = ${phone}`),
  ];

  if (whereClauses.length === 0) {
    return { signedIn: true as const, userId, patient: null };
  }

  const candidates = await getDb()
    .select({
      id: patients.id,
      fullName: patients.fullName,
      email: patients.email,
      phone: patients.phone,
      loyaltyPoints: patients.loyaltyPoints,
      portalNotificationsEnabled: patients.portalNotificationsEnabled,
    })
    .from(patients)
    .where(and(isNull(patients.archivedAt), or(...whereClauses)))
    .limit(10);

  let patient: {
    id: string;
    fullName: string;
    loyaltyPoints: number;
    portalNotificationsEnabled: boolean;
  } | null = null;

  const matchSingle = (predicate: (row: (typeof candidates)[number]) => boolean) => {
    const matches = candidates.filter(predicate);
    if (matches.length === 1) {
      const m = matches[0];
      return {
        id: m.id,
        fullName: m.fullName,
        loyaltyPoints: m.loyaltyPoints,
        portalNotificationsEnabled: m.portalNotificationsEnabled,
      };
    }
    return null;
  };

  for (const email of candidateEmails) {
    patient = matchSingle((row) => (row.email?.trim().toLowerCase() ?? "") === email);
    if (patient) break;
  }
  if (!patient) {
    for (const phone of candidatePhones) {
      patient = matchSingle((row) => normalizeLocalPhone(row.phone) === phone);
      if (patient) break;
    }
  }

  return {
    signedIn: true as const,
    userId,
    patient,
  };
});
