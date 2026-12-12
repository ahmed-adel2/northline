import { cookies } from "next/headers";

export type PublicLocale = "en" | "ar";

export const PUBLIC_LOCALE_COOKIE = "northline_public_locale";

export async function getPublicLocale(): Promise<PublicLocale> {
  try {
    const store = await cookies();
    const value = store.get(PUBLIC_LOCALE_COOKIE)?.value;
    return value === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}
