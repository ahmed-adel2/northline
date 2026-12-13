"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Show, UserButton, useUser, useOrganizationList } from "@clerk/nextjs";
import { ArrowUpRight, BrandSymbol } from "@/components/icons";
import { usePublicLocale } from "@/components/public/public-locale-provider";

export function SiteHeader({ showPricelist, showPatientAccount }: { showPricelist: boolean; showPatientAccount: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const { isAr, toggleLocale } = usePublicLocale();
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
  const showAccountLink = showPatientAccount && orgListLoaded && !isAdmin;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    navRef.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        navRef.current?.contains(event.target as Node) ||
        menuToggleRef.current?.contains(event.target as Node)
      ) return;
      setMobileMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileMenuOpen(false);
      menuToggleRef.current?.focus();
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: "/", label: isAr ? "الرئيسية" : "Home" },
    { href: "/about", label: isAr ? "عن العيادة" : "About" },
    { href: "/team", label: isAr ? "الفريق الطبي" : "Team" },
    { href: "/services", label: isAr ? "الخدمات" : "Services" },
    { href: "/cases", label: isAr ? "الحالات" : "Cases" },
    { href: "/testimonials", label: isAr ? "آراء المرضى" : "Testimonials" },
    { href: "/contact", label: isAr ? "تواصل معنا" : "Contact" },
  ];
  if (showPricelist) navLinks.splice(4, 0, { href: "/pricelist", label: isAr ? "قائمة الأسعار" : "Pricelist" });

  return (
    <header className={`site-header ${scrolled ? "scrolled" : ""}`} role="banner">
      <Link className="brand" href="/">
        <span className="brand-symbol" aria-hidden="true"><BrandSymbol /></span>
        <span className="brand-type">
          <strong>{isAr ? "نورث لاين" : "Northline"}</strong>
          <span>{isAr ? "عيادة الأسنان" : "Dental Clinic"}</span>
        </span>
      </Link>

      <nav
        id="main-nav"
        ref={navRef}
        className={`main-nav  ${mobileMenuOpen ? "open" : ""}`}
        aria-label="Main navigation"
        onBlur={(event) => {
          const nextTarget = event.relatedTarget as Node | null;
          if (
            navRef.current?.contains(nextTarget) ||
            menuToggleRef.current?.contains(nextTarget)
          ) return;
          setMobileMenuOpen(false);
        }}
      >
        <ul className="nav-list">
          <li className="nav-locale-item">
            <button
              type="button"
              className={`locale-toggle-btn${isAr ? " is-ar" : ""}`}
              onClick={toggleLocale}
              aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
              title={isAr ? "Switch to English" : "التبديل إلى العربية"}
            >
              <span className="locale-toggle-track" aria-hidden="true">
                <span className="locale-toggle-label locale-toggle-ar" lang="ar">عربي</span>
                <span className="locale-toggle-label locale-toggle-en" lang="en">EN</span>
              </span>
            </button>
          </li>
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
        {showAccountLink && (
          <Show when="signed-in">
          <ul className="patient-account-mobile-nav">
            <li>
              <Link
                href="/account"
                className="button-secondary mt-[2px]"
                aria-current={pathname === "/account" ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                {isAr ? "الحساب" : "Account"}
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
              <span>{isAr ? "تسجيل الدخول" : "Sign in"}</span>
              <ArrowUpRight />
            </Link>
          }
        >
          {/* Only rendered if the user has role 'Admin' (org:admin) in an organization */}
          {isAdmin && (
            <Link
              href="/dashboard"
              className="button button-header button-staff-badge"
              title={isAr ? "فتح لوحة تحكم الطاقم" : "Open Staff Dashboard"}
            >
              <span>{isAr ? "لوحة التحكم" : "Dashboard"}</span>
              <ArrowUpRight />
            </Link>
          )}
          {showAccountLink && (
            <Link
              href="/account"
              className="button button-header button-staff-badge"
              id="patient-account-button"
              title={isAr ? "فتح الحساب" : "Open Account"}
            >
              <span>{isAr ? "الحساب" : "Account"}</span>
            </Link>
          )}

          {/* User profile & Clerk UserButton */}
          <div className="header-user-profile">
            <span className="header-user-name">
              {isAr ? "مرحباً، " : "Hello, "}{user?.firstName || user?.username || (isAr ? "مستخدم" : "User")}
            </span>
            <UserButton />
          </div>
        </Show>

        <button
          ref={menuToggleRef}
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={mobileMenuOpen}
          aria-controls="main-nav"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileMenuOpen((isOpen) => !isOpen)}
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
