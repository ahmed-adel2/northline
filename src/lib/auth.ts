import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, staffMembers } from "@/db";

export type Role = "owner" | "dentist" | "receptionist" | "visitor";
export type Session = { userId: string; name: string; role: Role; staffId: string | null };

const PERMS: Record<string, Role[]> = {
  "patients:write": ["owner", "dentist", "receptionist"],
  "patients:archive": ["owner"],
  "appointments:write": ["owner", "dentist", "receptionist"],
  "tasks:write": ["owner", "dentist", "receptionist"],
  "settings:write": ["owner"],
  "staff:write": ["owner"],
  "treatment_plans:write": ["owner", "dentist"],
  "clinical:write": ["owner", "dentist"],
  "labs:write": ["owner", "dentist", "receptionist"],
  "invoices:write": ["owner", "receptionist"],
  "inventory:write": ["owner", "dentist", "receptionist"],
  "staff:read": ["owner", "visitor"],
  "finance:read": ["owner", "visitor"],
  "expenses:write": ["owner"],
  "reservations:manage": ["owner", "dentist", "receptionist"],
  "reports:export": ["owner", "receptionist", "visitor"],
};

export function can(role: Role, perm: keyof typeof PERMS | string) {
  // Clinic owner/admin always has permission to edit and view everything
  if (role === "owner") return true;
  return (PERMS[perm] ?? ["owner"]).includes(role);
}

const checkClerkOrgMembership = unstable_cache(
  async (userId: string): Promise<boolean> => {
    const configuredOrgId = process.env.CLERK_NORTHLINE_ORG_ID || process.env.CLERK_ORG_ID;
    const client = await clerkClient();
    const memberships = await client.users.getOrganizationMembershipList({ userId });
    return memberships.data.some((membership) => {
      if (configuredOrgId) return membership.organization.id === configuredOrgId;
      return Boolean(
        membership.organization.slug?.toLowerCase().includes("northline") ||
        membership.organization.name?.toLowerCase().includes("northline"),
      );
    });
  },
  ["clerk-northline-org-member"],
  { revalidate: 30 },
);

export const isNorthlineOrgMember = cache(async (
  userId: string,
  orgId?: string | null,
  orgSlug?: string | null,
): Promise<boolean> => {
  const configuredOrgId = process.env.CLERK_NORTHLINE_ORG_ID || process.env.CLERK_ORG_ID;
  if (orgId) {
    if (configuredOrgId ? orgId === configuredOrgId : Boolean(orgSlug?.toLowerCase().includes("northline"))) {
      return true;
    }
  }

  return checkClerkOrgMembership(userId);
});

/** Resolves an active Northline organization member to their linked clinic role. Cached per request. */
export const getSession = cache(async (): Promise<Session> => {
  const { userId, orgId, orgSlug } = await auth();
  if (!userId) redirect("/sign-in");

  const isMember = await isNorthlineOrgMember(userId, orgId, orgSlug);
  if (!isMember) redirect("/403");

  const db = getDb();
  const [row] = await db
    .select()
    .from(staffMembers)
    .where(eq(staffMembers.clerkUserId, userId))
    .limit(1);

  if (row) {
    if (!row.active) redirect("/403");
    return { userId, name: row.fullName, role: row.role, staffId: row.id };
  }

  const u = await currentUser();
  const primaryEmail = u?.primaryEmailAddress;
  const email = primaryEmail?.verification?.status === "verified"
    ? primaryEmail.emailAddress.trim().toLowerCase()
    : null;

  // If user has an existing staff record matched by email, bind their clerkUserId
  if (email) {
    const matches = await db
      .select()
      .from(staffMembers)
      .where(and(
        sql`lower(${staffMembers.email}) = ${email}`,
        or(isNull(staffMembers.clerkUserId), eq(staffMembers.clerkUserId, userId)),
      ))
      .limit(2);
    if (matches.length === 1) {
      const byEmail = matches[0];
      if (!byEmail.active) redirect("/403");
      const [updated] = await db
        .update(staffMembers)
        .set({ clerkUserId: userId, updatedAt: new Date() })
        .where(eq(staffMembers.id, byEmail.id))
        .returning();
      if (!updated?.active) redirect("/403");
      return { userId, name: updated.fullName, role: updated.role, staffId: updated.id };
    }
  }

  redirect("/403");
});

export async function requirePerm(perm: string) {
  const s = await getSession();
  if (!can(s.role, perm)) redirect("/403");
  return s;
}

export async function requireViewAccess(perm: string) {
  const s = await getSession();
  if (s.role !== "visitor" && !can(s.role, perm)) redirect("/403");
  return s;
}
