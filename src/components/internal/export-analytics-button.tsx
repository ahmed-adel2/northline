"use client";

import { logReportExport } from "@/app/(app)/invoices/actions";
import type { AnalyticsBucket, AnalyticsRange } from "@/lib/analytics";
import { downloadCsv } from "@/lib/format";

interface ExportAnalyticsButtonProps {
  range: AnalyticsRange;
  periodLabel: string;
  buckets: AnalyticsBucket[];
}

export function ExportAnalyticsButton({
  range,
  periodLabel,
  buckets,
}: ExportAnalyticsButtonProps) {
  const handleExport = async () => {
    try {
      await logReportExport(
        "analytics_excel_report",
        `${periodLabel} (${range}) revenue and clinic KPIs`,
      );
    } catch (e) {
      console.warn("Audit export log error:", e);
    }

    const headers = [
      "Period",
      "Billed (EGP)",
      "Patient paid (EGP)",
      "Insurer approved (EGP)",
      "Insurer reimbursed (EGP)",
      "Expenses (EGP)",
      "Net recorded cash after expenses (EGP)",
    ];

    const rows = buckets.map((b) => {
      const net = b.patientPaid + b.reimbursed - b.expenses;
      const period = b.key === "undated" ? "Approval date not recorded" : b.label;
      return [period, b.billed, b.patientPaid, b.approved, b.reimbursed, b.expenses, net];
    });

    downloadCsv(
      `Northline-Analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    );
  };

  return (
    <button
      type="button"
      className="button button-secondary"
      onClick={handleExport}
      disabled={buckets.length === 0}
      title={buckets.length === 0 ? "No data in selected period to export" : `Export ${periodLabel} to Excel / CSV`}
    >
      Export {range} to Excel / CSV
    </button>
  );
}
