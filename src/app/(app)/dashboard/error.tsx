"use client";

export default function DashboardError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <section className="card" role="alert" style={{ padding: "1.5rem" }}>
      <h1 style={{ marginTop: 0 }}>Dashboard could not load</h1>
      <p style={{ color: "var(--clinic-muted)" }}>
        The dashboard data request was interrupted. Try loading it again.
      </p>
      <button type="button" className="button button-primary" onClick={retry}>
        Retry dashboard
      </button>
    </section>
  );
}
