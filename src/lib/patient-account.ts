import { auth, currentUser } from "@clerk/nextjs/server";
import { and, isNull, sql } from "drizzle-orm";
import { getDb, patients } from "@/db";
import { isNorthlineOrgMember } from "@/lib/auth";

export async function getCurrentPatientAccount() {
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
  const phones = Array.from(new Set(
    user.phoneNumbers
      .filter((number) => number.verification?.status === "verified")
      .map((number) => number.phoneNumber.replace(/\D/g, ""))
      .filter((number) => number.length >= 7),
  ));
  const primaryEmail = user.primaryEmailAddress?.verification?.status === "verified"
    ? user.primaryEmailAddress.emailAddress.trim().toLowerCase()
    : null;
  const primaryPhone = user.primaryPhoneNumber?.verification?.status === "verified"
    ? user.primaryPhoneNumber.phoneNumber.replace(/\D/g, "")
    : null;
  const conditions = [
    ...(primaryEmail ? [sql`lower(trim(${patients.email})) = ${primaryEmail}`] : []),
    ...(primaryPhone ? [sql`regexp_replace(${patients.phone}, '[^0-9]', '', 'g') = ${primaryPhone}`] : []),
    ...emails
      .filter((email) => email !== primaryEmail)
      .map((email) => sql`lower(trim(${patients.email})) = ${email}`),
    ...phones
      .filter((phone) => phone !== primaryPhone)
      .map((phone) => sql`regexp_replace(${patients.phone}, '[^0-9]', '', 'g') = ${phone}`),
  ];

  const db = getDb();
  let patient: {
    id: string;
    fullName: string;
    loyaltyPoints: number;
    portalNotificationsEnabled: boolean;
  } | null = null;
  for (const condition of conditions) {
    const matches = await db
      .select({
        id: patients.id,
        fullName: patients.fullName,
        loyaltyPoints: patients.loyaltyPoints,
        portalNotificationsEnabled: patients.portalNotificationsEnabled,
      })
      .from(patients)
      .where(and(isNull(patients.archivedAt), condition))
      .limit(2);
    if (matches.length === 1) {
      patient = matches[0];
      break;
    }
  }

  return {
    signedIn: true as const,
    userId,
    patient,
  };
}
