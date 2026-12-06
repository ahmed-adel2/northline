"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Expense } from "@/db";
import { fmtDate, formatCurrency } from "@/lib/format";
import { createExpense } from "./actions";

export function ExpenseClient({ initialExpenses }: { initialExpenses: Expense[] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await createExpense(new FormData(form));
      if (!result.ok) {
        setError(result.error ?? "The expense could not be recorded.");
        return;
      }
      form.reset();
      setSuccess("Expense recorded.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The expense could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  const visibleTotal = initialExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);

  return (
    <div className="expenses-wrap">
      <div className="page-header">
        <div>
          <h1>Expense ledger</h1>
          <p className="page-header-sub">Record actual clinic expenses. Only recorded entries feed practice analytics.</p>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Record an expense</h2>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          <div className="modal-grid-2">
            <div className="modal-field">
              <label htmlFor="expense-category">Category</label>
              <input id="expense-category" name="category" className="modal-input" required maxLength={80} placeholder="Rent, supplies, utilities" />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-description">Description</label>
              <input id="expense-description" name="description" className="modal-input" required maxLength={180} placeholder="What was paid for?" />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-amount">Amount (EGP)</label>
              <input id="expense-amount" name="amount" className="modal-input" type="number" min="0.01" step="0.01" required />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-date">Expense date</label>
              <input id="expense-date" name="expenseDate" className="modal-input" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-supplier">Supplier (optional)</label>
              <input id="expense-supplier" name="supplier" className="modal-input" maxLength={120} />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-payment">Payment method (optional)</label>
              <input id="expense-payment" name="paymentMethod" className="modal-input" maxLength={40} placeholder="Cash, bank transfer" />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-reference">Reference (optional)</label>
              <input id="expense-reference" name="reference" className="modal-input" maxLength={100} />
            </div>
            <div className="modal-field">
              <label htmlFor="expense-notes">Notes (optional)</label>
              <input id="expense-notes" name="notes" className="modal-input" maxLength={500} />
            </div>
          </div>
          {error && <p role="alert" className="m-error">{error}</p>}
          {success && <p role="status" className="m-success">{success}</p>}
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? "Recording…" : "Record expense"}
          </button>
        </form>
      </section>

      <section className="card analytics-table-card">
        <div className="card-header">
          <div>
            <h2>Recent recorded expenses</h2>
            <p className="page-header-sub">Latest {initialExpenses.length} entries · visible-entry total: EGP {formatCurrency(visibleTotal)}</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table" aria-label="Recent recorded expenses">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Category</th>
                <th scope="col">Description</th>
                <th scope="col">Supplier</th>
                <th scope="col">Payment</th>
                <th scope="col">Reference</th>
                <th scope="col" style={{ textAlign: "right" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {initialExpenses.length === 0 ? (
                <tr><td colSpan={7}>No expenses have been recorded yet.</td></tr>
              ) : initialExpenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{fmtDate(expense.expenseDate)}</td>
                  <td>{expense.category}</td>
                  <td>{expense.description}</td>
                  <td>{expense.supplier || "—"}</td>
                  <td>{expense.paymentMethod || "—"}</td>
                  <td>{expense.reference || "—"}</td>
                  <td className="numeric" style={{ textAlign: "right" }}>EGP {formatCurrency(Number(expense.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
