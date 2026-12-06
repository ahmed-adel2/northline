import { desc } from "drizzle-orm";
import { getDb, expenses } from "@/db";
import { requirePerm } from "@/lib/auth";
import { ExpenseClient } from "./expense-client";

export const metadata = { title: "Expense Ledger — Northline Dental Clinic" };

export default async function ExpensesPage() {
  await requirePerm("finance:read");
  const rows = await getDb().select().from(expenses)
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
    .limit(200);
  return <ExpenseClient initialExpenses={rows} />;
}
