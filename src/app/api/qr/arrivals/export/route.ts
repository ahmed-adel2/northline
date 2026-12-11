import { and, desc, gte, lt } from "drizzle-orm";
import { getDb, patientArrivals } from "@/db";
import { logAudit } from "@/lib/audit";
import { requirePerm } from "@/lib/auth";
import { addDays, clinicDateKey, clinicDateTimeToDate, csvCell, fmtDate } from "@/lib/format";

const TIME_ZONE = "Africa/Cairo";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function errorResponse(message: string) {
  return new Response(message, {
    status: 400,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const session = await requirePerm("reports:export");
  const params = new URL(request.url).searchParams;
  const startDate = params.get("startDate") ?? "";
  const endDate = params.get("endDate") ?? "";
  if (!validDate(startDate) || !validDate(endDate)) {
    return errorResponse("Choose valid start and end dates to export arrivals.");
  }
  const dayCount = (Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86400000 + 1;
  if (dayCount < 1) return errorResponse("The start date must be on or before the end date.");
  if (dayCount > 90) return errorResponse("Arrival exports are limited to 90 days. Choose a shorter date range.");

  const startAt = clinicDateTimeToDate(startDate, "00:00", TIME_ZONE);
  const endAt = clinicDateTimeToDate(addDays(endDate, 1), "00:00", TIME_ZONE);
  const arrivals = await getDb()
    .select({
      arrivedAt: patientArrivals.arrivedAt,
      patientId: patientArrivals.patientId,
    })
    .from(patientArrivals)
    .where(and(gte(patientArrivals.arrivedAt, startAt), lt(patientArrivals.arrivedAt, endAt)))
    .orderBy(desc(patientArrivals.arrivedAt));

  const headings = [
    "Date (Africa/Cairo)",
    "Time (Africa/Cairo)",
    "Matched to patient record",
  ];
  const rows = arrivals.map((arrival) => {
    const dateKey = clinicDateKey(arrival.arrivedAt, TIME_ZONE);
    const date = fmtDate(dateKey);
    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    }).format(arrival.arrivedAt);

    return [date, time, arrival.patientId !== null ? "Yes" : "No"].map(csvCell).join(",");
  });
  const csv = `\uFEFF${[headings.map(csvCell).join(","), ...rows].join("\r\n")}`;
  await logAudit(session, {
    action: "export",
    entity: "patient_arrivals",
    after: { startDate, endDate, rowCount: arrivals.length, fields: headings },
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="northline-arrivals-${startDate}-${endDate}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
