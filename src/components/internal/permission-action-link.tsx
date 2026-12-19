import Link from "next/link";
import type { CSSProperties, HTMLAttributeAnchorTarget, ReactNode } from "react";

export function PermissionActionLink({
  href,
  disabled,
  className,
  children,
  style,
  target,
  rel,
  disabledReason,
}: {
  href: string;
  disabled: boolean;
  className: string;
  children: ReactNode;
  style?: CSSProperties;
  target?: HTMLAttributeAnchorTarget;
  rel?: string;
  disabledReason?: string;
}) {
  if (disabled) {
    return (
      <button type="button" className={className} style={style} disabled title={disabledReason ?? "Read-only access"}>
        {children}
      </button>
    );
  }

  return <Link href={href} className={className} style={style} target={target} rel={rel}>{children}</Link>;
}
