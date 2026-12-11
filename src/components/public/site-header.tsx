"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Show, UserButton, useUser, useOrganizationList } from "@clerk/nextjs";
import { ArrowUpRight, BrandSymbol } from "@/components/icons";

export function SiteHeader({ showPricelist, showPatientAccount }: { showPricelist: boolean; showPatientAccount: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useUser();
  const { userMemberships, isLoaded: orgListLoaded } = useOrganizationList({
    userMemberships: true,
  });

  // Read role dynamically from Clerk's organization membership list
  const isAdmin = Boolean(
    orgListLoaded &&
    userMemberships?.data?.some(
      (mem) => mem.role === "org:admin" || mem.role === "admin"
    )
  );
  const showLoyaltyLink = showPatientAccount && orgListLoaded && !isAdmin;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/team", label: "Team" },
    { href: "/services", label: "Services" },
    { href: "/cases", label: "Cases" },
    { href: "/testimonials", label: "Testimonials" },
    { href: "/contact", label: "Contact" },

  ];
  if (showPricelist) navLinks.splice(4, 0, { href: "/pricelist", label: "Pricelist" });

  return (
    <header className={`site-header ${scrolled ? "scrolled" : ""}`} role="banner">
      <Link className="brand" href="/">
        <span className="brand-symbol" aria-hidden="true"><BrandSymbol /></span>
        <span className="brand-type">
          <strong>Northline</strong>
          <span>Dental Clinic</span>
        </span>
      </Link>

      <nav id="main-nav" className={`main-nav  ${mobileMenuOpen ? "open" : ""}`} aria-label="Main navigation">
        <ul className="nav-list">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={isActive ? "active" : ""}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
        {showLoyaltyLink && (
          <Show when="signed-in">
          <ul className="loyalty-mobile-nav">
            <li>
              <Link
                href="/loyalty-points"
                className="button-secondary mt-[2px]"
                aria-current={pathname === "/loyalty-points" ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                Loyalty Points
              </Link>
            </li>
          </ul>
          </Show>
        )}
      </nav>

      <div className="header-actions">
        <Show
          when="signed-in"
          fallback={
            <Link href="/sign-in" className="button button-header">
              <span>Sign in</span>
              <ArrowUpRight />
            </Link>
          }
        >
          {/* Only rendered if the user has role 'Admin' (org:admin) in an organization */}
          {isAdmin && (
            <Link
              href="/dashboard"
              className="button button-header button-staff-badge"
              title="Open Staff Dashboard"
            >
              <span>Dashboard</span>
              <ArrowUpRight />
            </Link>
          )}
          {showLoyaltyLink && (
            <Link
              href="/loyalty-points"
              className="button button-header button-staff-badge"
              id="loyalty-points-button"
              title="Open loyalty points"
            >
              <span>Loyalty Points</span>
            </Link>
          )}

          {/* User profile & Clerk UserButton */}
          <div className="header-user-profile">
            <span className="header-user-name">
              Hello, {user?.firstName || user?.username || "User"}
            </span>
            <UserButton />
          </div>
        </Show>

        <button
          className="mobile-menu-toggle"
          aria-expanded={mobileMenuOpen}
          aria-controls="main-nav"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? (
            <svg className="inline-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="inline-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 12h18M3 6h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
}
