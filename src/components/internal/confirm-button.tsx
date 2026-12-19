"use client";

/** Submit button that asks before a destructive action. Use inside a <form action={...}>. */
export function ConfirmButton({ message, children, className, disabled, title }: { message: string; children: React.ReactNode; className?: string; disabled?: boolean; title?: string }) {
  return (
    <button type="submit" className={className} disabled={disabled} title={title} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
