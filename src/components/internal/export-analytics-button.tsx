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
      "Revenue (EGP)",
      "Collected (EGP)",
      "Expenses (EGP)",
      "Net Profit (EGP)",
      "Collection Rate (%)",
    ];

    const rows = buckets.map((b) => {
      const net = b.collected - b.expenses;
      const rate = b.revenue > 0 ? Math.round((b.collected / b.revenue) * 100) : 0;
      return [b.label, b.revenue, b.collected, b.expenses, net, `${rate}%`];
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
