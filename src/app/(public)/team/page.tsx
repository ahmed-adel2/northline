import { and, asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, staffMembers } from "@/db";
import { TeamClient } from "./team-client";

export const metadata = { title: "Meet Our Team — Northline Dental Clinic" };

export default async function TeamPage() {
  await connection();

  const loadDoctors = () =>
    getDb()
      .select({
        id: staffMembers.id,
        fullName: staffMembers.fullName,
        specialty: staffMembers.specialty,
        color: staffMembers.color,
        publicTitle: staffMembers.publicTitle,
        experience: staffMembers.experience,
        availability: staffMembers.availability,
        languages: staffMembers.languages,
        qualifications: staffMembers.qualifications,
        bio: staffMembers.bio,
        philosophy: staffMembers.philosophy,
      })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.active, true),
          eq(staffMembers.role, "dentist"),
        ),
      )
      .orderBy(asc(staffMembers.fullName));

  let doctors: Awaited<ReturnType<typeof loadDoctors>> = [];
  try {
    doctors = await loadDoctors();
  } catch (err) {
    console.error("Failed to load team doctors (retrying once):", err);
    try {
      doctors = await loadDoctors();
    } catch (retryErr) {
      console.error("Failed to load team doctors after retry:", retryErr);
    }
  }

  return <TeamClient doctors={doctors} />;
}
