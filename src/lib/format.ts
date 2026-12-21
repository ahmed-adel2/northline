export const CURRENCY = process.env.NEXT_PUBLIC_CLINIC_CURRENCY ?? "EGP";

export const patientCode = (no: number) => `P-${String(no).padStart(3, "0")}`;
export const parsePatientCode = (c: string) => {
  const m = /^P-(\d+)$/i.exec(c);
  return m ? Number(m[1]) : null;
};

export function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "—";
  return `${match[3]}-${match[2]}-${match[1]}`;
}
export function fmtTime(t: string) {
  const match = /^(\d{2}):(\d{2})/.exec(t);
  if (!match) return t;
  const hour = Number(match[1]);
  const minute = match[2];
  if (hour > 23) return t.slice(0, 5);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
}
export function fmtDateTime(value: Date) {
  const tz = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo";
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => dateParts.find((item) => item.type === type)?.value ?? "";
  const day = part("day");
  const month = part("month");
  const year = part("year");
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
  return `${day}-${month}-${year} ${time}`;
}
export const fmtMoney = (n: number | string) =>
  `${CURRENCY} ${new Intl.NumberFormat("en-EG", { maximumFractionDigits: 0 }).format(Number(n))}`;

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-EG", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

/** Today's date in the clinic's timezone as YYYY-MM-DD. */
export function todayISO() {
  const tz = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo";
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

export function currentClinicTime() {
  const tz = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

/** Format a Date into YYYY-MM-DD in a clinic timezone. */
export function clinicDateKey(
  date: Date,
  timeZone = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo",
) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function clinicDateTimeToDate(
  date: string,
  time: string,
  timeZone = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo",
) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.slice(0, 5).split(":").map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(wallClock));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const representedWallClock = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
  );
  return new Date(wallClock + wallClock - representedWallClock);
}
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/**
 * Normalize phone numbers so Egyptian numbers drop any country code (+20 / 0020 / 20)
 * and start directly with `01...`. Non-Egyptian numbers keep digits only.
 */
export function normalizeLocalPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00201") && digits.length >= 13) return `0${digits.slice(4)}`;
  if (digits.startsWith("201") && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith("2001") && digits.length === 13) return digits.slice(2);
  if (digits.startsWith("1") && digits.length === 10) return `0${digits}`;
  return digits;
}

/** Generate a collision-resistant human-readable reference code (e.g. INV-20261221-A3F9C2). */
export function generateRefCode(prefix: string): string {
  const datePart = todayISO().replaceAll("-", "");
  const rand = crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

/** Escape a CSV cell value and neutralise spreadsheet formula injection. */
export function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

/** Trigger a client-side UTF-8 CSV download with BOM for Excel compatibility. */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
) {
  const csvContent =
    "\uFEFF" +
    [
      headers.map(csvCell).join(","),
      ...rows.map((row) => row.map(csvCell).join(",")),
    ].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
