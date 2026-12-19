import { requireViewAccess } from "@/lib/auth";
import { clinicSettings, getDb } from "@/db";
import { SettingsClient } from "./settings-client";
import { DEFAULT_OPENING_HOURS, type OpeningHour } from "@/lib/public-clinic-settings";

export const metadata = { title: "Clinic Settings — Northline Dental Clinic" };

export default async function SettingsPage() {
  const session = await requireViewAccess("settings:write");
  const db = getDb();
  const [row] = await db.select().from(clinicSettings).limit(1);

  const initialSettings = {
    clinicName: row?.clinicName || "Northline Dental Clinic",
    branchName: row?.branchName || "Main Branch",
    address: row?.address || "1 Tahrir Square, Downtown, Cairo, Egypt",
    phone: row?.phone || "+20 2 2222 3333",
    email: row?.email || "hello@northline.clinic",
    taxId: row?.taxId || "310122393500003",
    publicPricelist: row?.publicPricelist ?? true,
    loyaltyEnabled: row?.loyaltyEnabled ?? true,
    openingHours: Array.isArray(row?.openingHours) && row.openingHours.length === 7
      ? (row.openingHours as OpeningHour[])
      : DEFAULT_OPENING_HOURS,
  };

  return <SettingsClient initialSettings={initialSettings} readOnly={session.role === "visitor"} />;
}
