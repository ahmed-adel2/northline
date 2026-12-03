export function ArrowUpRight({
  className = "inline-icon",
  strokeWidth = 1.5,
}: {
  className?: string;
  strokeWidth?: number | string;
}) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 12 12 4M5 4h7v7"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandSymbol() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 3.5c-2.2 0-3.7 1.1-5.7 1.1-1.7 0-3.4-.8-5.1.1-2 1.1-2.2 4.2-1.7 7.2.8 4.9 3.5 13.8 6.2 16.1 1.5 1.3 2.8.2 3.4-2.2.7-2.7 1-5.1 2.9-5.1s2.2 2.4 2.9 5.1c.6 2.4 1.9 3.5 3.4 2.2 2.7-2.3 5.4-11.2 6.2-16.1.5-3 .3-6.1-1.7-7.2-1.7-.9-3.4-.1-5.1-.1-2 0-3.5-1.1-5.7-1.1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M16 8v8m-4-4h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function FacebookIcon() {
  return (
    <svg className="footer-social-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M18 10a8 8 0 1 0-9.25 7.9v-5.59H6.72V10h2.03V8.24c0-2.01 1.2-3.12 3.03-3.12.88 0 1.8.16 1.8.16v1.98h-1.01c-.99 0-1.3.62-1.3 1.25V10h2.23l-.36 2.31h-1.87v5.59A8 8 0 0 0 18 10Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function InstagramIcon() {
  return (
    <svg className="footer-social-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="15" height="15" rx="4.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="14.6" cy="5.4" r="1" fill="currentColor" />
    </svg>
  );
}

export function LinkedInIcon() {
  return (
    <svg className="footer-social-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.75 3.25a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM1.75 6.75h3v10h-3v-10Zm5 0h2.88v1.37h.04c.4-.76 1.38-1.56 2.85-1.56 3.05 0 3.61 2.01 3.61 4.62v5.57h-3v-4.94c0-1.18-.02-2.7-1.64-2.7-1.65 0-1.9 1.29-1.9 2.62v5.02h-3v-10Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function WhatsAppIcon({
  className,
  size,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      <path d="M8 12h.01M12 12h.01M16 12h.01" strokeWidth="2.5" />
    </svg>
  );
}
