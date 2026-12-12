"use client";

import Link from "next/link";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { usePublicLocale } from "@/components/public/public-locale-provider";
import {
  ArrowUpRight as BaseArrowUpRight,
  BrandSymbol,
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  WhatsAppIcon as BaseWhatsAppIcon,
} from "@/components/icons";

function ArrowUp() {
  return (
    <svg className="inline-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3v10M4 7l4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowUpRight() {
  return <BaseArrowUpRight strokeWidth={1.8} />;
}

function MailIcon() {
  return (
    <svg className="footer-social-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 4.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 14V6A1.5 1.5 0 0 1 3 4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m2 5.5 8 5.5 8-5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsAppIcon() {
  return <BaseWhatsAppIcon className="footer-social-icon" />;
}

const footerLinks = [
  { href: "/about", label: "About Northline" },
  { href: "/team", label: "Medical Team" },
  { href: "/services", label: "Services & Care" },
  { href: "/pricelist", label: "Transparent Pricelist" },
  { href: "/cases", label: "Clinical Cases" },
  { href: "/testimonials", label: "Patient Reviews" },
];

const baseSocialLinks = [
  { href: "https://facebook.com", label: "Facebook", ariaLabel: "Visit Northline on Facebook", icon: FacebookIcon },
  { href: "https://instagram.com", label: "Instagram", ariaLabel: "Visit Northline on Instagram", icon: InstagramIcon },
  { href: "https://linkedin.com", label: "LinkedIn", ariaLabel: "Visit Northline on LinkedIn", icon: LinkedInIcon },
];

export function SiteFooter({
  showPricelist,
  clinicName = "Northline Dental Clinic",
  address = "1 Tahrir Square, Downtown, Cairo, Egypt",
  phone = "+201011604114",
  email = "hello@northline.clinic",
}: {
  showPricelist: boolean;
  clinicName?: string;
  address?: string;
  phone?: string;
  email?: string;
}) {
  const { isAr } = usePublicLocale();
  const waNumber = phone.replace(/[^0-9]/g, "");
  const localizedFooterLinks = [
    { href: "/about", label: isAr ? "عن نورث لاين" : "About Northline" },
    { href: "/team", label: isAr ? "الفريق الطبي" : "Medical Team" },
    { href: "/services", label: isAr ? "الخدمات والرعاية" : "Services & Care" },
    { href: "/pricelist", label: isAr ? "قائمة الأسعار الشفافة" : "Transparent Pricelist" },
    { href: "/cases", label: isAr ? "الحالات السريرية" : "Clinical Cases" },
    { href: "/testimonials", label: isAr ? "آراء المرضى" : "Patient Reviews" },
  ];
  const socialLinks = [
    ...baseSocialLinks,
    { href: `mailto:${email}`, label: isAr ? "راسلنا" : "Email Us", ariaLabel: isAr ? "راسل فريق الرعاية" : "Email our care team", icon: MailIcon },
    { href: `https://wa.me/${waNumber}`, label: isAr ? "واتساب" : "WhatsApp", ariaLabel: isAr ? `تواصل مع ${clinicName} عبر واتساب` : `Chat with ${clinicName} on WhatsApp`, icon: WhatsAppIcon },
  ];
  const visibleFooterLinks = localizedFooterLinks.filter((link) => showPricelist || link.href !== "/pricelist");
  return (
    <footer className="site-footer" role="contentinfo">
      {/* Bold Hero Action Bar / Quick Booking Banner */}
      <div className="footer-banner-cta">
        <div className="footer-banner-copy">
          <h2 className="footer-banner-title">
            {isAr ? (
              <>رعاية أسنان استثنائية، صُممت <em>بدقة وتعاطف.</em></>
            ) : (
              <>Exceptional dental care, crafted with <em>precision & empathy.</em></>
            )}
          </h2>
          <p className="footer-banner-desc">
            {isAr
              ? "احجز استشارتك اليوم أو استكشف نهجنا السريري المصمم حول التواصل الواضح."
              : "Book your consultation today or explore our clinical approach designed around clear communication."}
          </p>
        </div>
        <div className="footer-banner-actions">
          <Link href="/contact" className="button button-primary footer-cta-btn">
            {isAr ? "اطلب استشارة" : "Request consultation"} <ArrowUpRight />
          </Link>
          <a href={`tel:${phone}`} className="button footer-phone-btn" dir="ltr">
            {phone}
          </a>
        </div>
      </div>

      <div className="footer-grid">
        {/* Brand & Clinic Statement Column */}
        <div className="footer-brand-col">
          <Link className="brand footer-brand" href="/" aria-label={isAr ? "الصفحة الرئيسية لعيادة نورث لاين للأسنان" : "Northline Dental Clinic Home"}>
            <span className="brand-symbol" aria-hidden="true"><BrandSymbol /></span>
            <span className="brand-type">
              <strong>{isAr ? "نورث لاين" : "Northline"}</strong>
              <span>{isAr ? "عيادة الأسنان" : "Dental Clinic"}</span>
            </span>
          </Link>
          <p className="footer-tagline">
            {isAr
              ? "نورث لاين عيادة أسنان حديثة مكرسة للرعاية الوقائية والترميمية والتجميلية المبنية على الأدلة."
              : "Northline is a modern dental practice dedicated to evidence-based preventive, restorative, and aesthetic oral healthcare."}
          </p>
        </div>

        {/* Navigation Column */}
        <div className="footer-col">
          <h3 className="footer-col-title">{isAr ? "التنقل" : "Navigation"}</h3>
          <nav className="footer-nav" aria-label={isAr ? "تصفح التذييل" : "Footer navigation"}>
            <ul className="footer-link-list">
              {visibleFooterLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="footer-link-item">
                    <span>{link.label}</span>
                    <span className="footer-link-arrow" aria-hidden="true">{isAr ? "←" : "→"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Contact Details Column */}
        <div className="footer-col footer-contact">
          <h3 className="footer-col-title">{isAr ? "تفاصيل العيادة" : "Clinic Details"}</h3>
          <address className="footer-address">
            <div className="footer-address-item">
              <span className="address-label">{isAr ? "الموقع" : "Location"}</span>
              <p>
                <a
                  href={googleMapsSearchUrl(address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-contact-link font-wrap"
                >
                  {address}
                </a>
              </p>
            </div>
            <div className="footer-address-item">
              <span className="address-label">{isAr ? "أرقام التواصل المباشر" : "Direct Lines"}</span>
              <p>
                <a href={`tel:${phone}`} className="footer-contact-link" dir="ltr">{phone}</a>
              </p>
              <p>
                <a href={`mailto:${email}`} className="footer-contact-link">{email}</a>
              </p>
            </div>
          </address>
        </div>

        {/* Connect & Portal Column */}
        <div className="footer-col footer-social">
          <h3 className="footer-col-title">{isAr ? "تواصل معنا" : "Connect & Portal"}</h3>
          <p className="footer-col-desc">
            {isAr
              ? "ابقَ على اطلاع بنصائح صحة الفم وتحديثات الحالات السريرية وأخبار العيادة."
              : "Stay updated with oral wellness tips, clinical case updates, and community news."}
          </p>
          <ul className="social-list" aria-label="Social media links">
            {socialLinks.map((social) => {
              const Icon = social.icon;
              return (
                <li key={social.label}>
                  <a
                    href={social.href}
                    aria-label={social.ariaLabel}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="social-button"
                  >
                    <Icon />
                    <span>{social.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Footer Bottom Bar */}
      <div className="footer-bottom">
        <div className="copyright-group">
          <p className="copyright">
            {isAr ? "© عيادة نورث لاين للأسنان" : "© Northline Dental Clinic"}
          </p>
          <p className="copyright-sub">
            {isAr ? (
              <>جميع الحقوق محفوظة. تصميم وتطوير <a href="https://rashads-web-dev.vercel.app" className="font-bold text-green-500 hover:text-blue-700" target="_blank" rel="noopener noreferrer">Rashad&apos;s Web Dev</a>.</>
            ) : (
              <>All Rights Reserved. Designed &amp; Developed by <a href="https://rashads-web-dev.vercel.app" className="font-bold text-green-500 hover:text-blue-700" target="_blank" rel="noopener noreferrer">Rashad&apos;s Web Dev</a>.</>
            )}
          </p>
        </div>
        <a href="#page-top" className="back-top" aria-label={isAr ? "العودة إلى أعلى الصفحة" : "Back to the top of this page"}>
          <span>{isAr ? "العودة للأعلى" : "Back to top"}</span>
          <span className="back-top-circle" aria-hidden="true">
            <ArrowUp />
          </span>
        </a>
      </div>
    </footer>
  );
}
