"use client";

import { useState, type FormEvent } from "react";
import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { waLink } from "@/lib/format";
import Link from "next/link";
import { usePublicLocale } from "@/components/public/public-locale-provider";

interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  treatment: string;
  quote: string;
  rating: number;
  category: "all" | "general" | "pediatric" | "restorative" | "cosmetic";
  categoryLabel: string;
  initials: string;
  avatarColor: string;
  accentHue: string;
  doctorSeen: string;
  date: string;
  verified: boolean;
  highlightTag: string;
}

const testimonials: TestimonialItem[] = [
  {
    id: "t1",
    name: "Mariam Al-Farsi",
    role: "Regular Patient",
    treatment: "Routine Cleaning & Preventive Exam",
    quote: "The dentist explained every detail with intraoral photos before starting. I knew exactly what to expect and what it would cost—zero ambiguity, zero stress.",
    rating: 5,
    category: "general",
    categoryLabel: "General Dentistry",
    initials: "MA",
    avatarColor: "oklch(91% 0.05 185)",
    accentHue: "oklch(48% 0.12 185)",
    doctorSeen: "Dr. Sarah Al-Rashid",
    date: "2 weeks ago",
    verified: true,
    highlightTag: "Transparent Care",
  },
  {
    id: "t2",
    name: "Khalid Nasser",
    role: "Parent of Paediatric Patient",
    treatment: "First Child Dental Visit & Fluoride",
    quote: "My 6-year-old child was anxious beforehand, but the entire nursing and paediatric team was calm, playful, and gentle. We left with smiles instead of tears.",
    rating: 5,
    category: "pediatric",
    categoryLabel: "Paediatric Care",
    initials: "KN",
    avatarColor: "oklch(92% 0.06 60)",
    accentHue: "oklch(56% 0.14 55)",
    doctorSeen: "Dr. Tariq Mansour",
    date: "1 month ago",
    verified: true,
    highlightTag: "Gentle with Kids",
  },
  {
    id: "t3",
    name: "Fatima Omani",
    role: "Restorative Patient",
    treatment: "Ceramic Inlay & Precision Filling",
    quote: "Clear pricing from day one with no surprise add-ons. I appreciated receiving a printed itemized breakdown before approving the restorative plan.",
    rating: 5,
    category: "restorative",
    categoryLabel: "Restorative Care",
    initials: "FO",
    avatarColor: "oklch(92% 0.05 145)",
    accentHue: "oklch(45% 0.12 150)",
    doctorSeen: "Dr. Laila Mansour",
    date: "3 weeks ago",
    verified: true,
    highlightTag: "Itemized Estimate",
  },
  {
    id: "t4",
    name: "Zaid Al-Harbi",
    role: "Cosmetic Patient",
    treatment: "Porcelain Veneers Consultation",
    quote: "The 3D preview showed me the anticipated contour before any tooth preparation occurred. Finding a clinic that respects conservative aesthetics is rare.",
    rating: 5,
    category: "cosmetic",
    categoryLabel: "Cosmetic & Smile Care",
    initials: "ZH",
    avatarColor: "oklch(93% 0.05 280)",
    accentHue: "oklch(50% 0.13 280)",
    doctorSeen: "Dr. Sarah Al-Rashid",
    date: "2 months ago",
    verified: true,
    highlightTag: "Digital Smile Preview",
  },
  {
    id: "t5",
    name: "Noura Al-Shehri",
    role: "Emergency Patient",
    treatment: "Urgent Relief & Root Canal Therapy",
    quote: "I called on a Saturday morning with severe tooth discomfort. They accommodated me within 45 minutes, administered pain relief promptly, and mapped out next steps.",
    rating: 5,
    category: "restorative",
    categoryLabel: "Emergency Care",
    initials: "NS",
    avatarColor: "oklch(91% 0.06 25)",
    accentHue: "oklch(52% 0.15 25)",
    doctorSeen: "Dr. Tariq Mansour",
    date: "Just yesterday",
    verified: true,
    highlightTag: "Rapid Relief",
  },
  {
    id: "t6",
    name: "Hassan Bin Yousef",
    role: "Preventive Care Member",
    treatment: "Airflow Stain Removal & Periodontal Care",
    quote: "Clean, calming environment with ultra-modern instrumentation. The dental hygienist was thorough and gave practical routine tips tailored to my gums.",
    rating: 5,
    category: "general",
    categoryLabel: "General Dentistry",
    initials: "HY",
    avatarColor: "oklch(92% 0.05 220)",
    accentHue: "oklch(48% 0.12 215)",
    doctorSeen: "Dr. Sarah Al-Rashid",
    date: "1 month ago",
    verified: true,
    highlightTag: "Modern Hygiene",
  },
];

const categories = [
  { id: "all", label: "All Experiences" },
  { id: "general", label: "General Dentistry" },
  { id: "pediatric", label: "Paediatric Care" },
  { id: "restorative", label: "Restorative" },
  { id: "cosmetic", label: "Cosmetic Smile" },
];

export default function Testimonials({ clinicPhone }: { clinicPhone: string }) {
  const { isAr } = usePublicLocale();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [messagePrepared, setMessagePrepared] = useState<boolean>(false);
  const [phoneError, setPhoneError] = useState("");
  const [rating, setRating] = useState(0);
  const [ratingError, setRatingError] = useState("");
  const [whatsAppFallbackUrl, setWhatsAppFallbackUrl] = useState<string | null>(null);

  const filteredTestimonials = testimonials.filter(
    (t) => selectedCategory === "all" || t.category === selectedCategory
  );

  function closeShareModal() {
    setShowShareModal(false);
    setMessagePrepared(false);
    setPhoneError("");
    setRating(0);
    setRatingError("");
    setWhatsAppFallbackUrl(null);
  }

  function handleShareSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const senderPhone = String(formData.get("phone") ?? "").trim();
    const phoneDigits = senderPhone.replace(/\D/g, "");
    const submittedRating = Number(formData.get("rating"));
    const treatment = String(formData.get("treatment") ?? "").trim();
    const story = String(formData.get("story") ?? "").trim();

    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setPhoneError("Enter a phone number with 7 to 15 digits.");
      return;
    }

    if (!Number.isInteger(submittedRating) || submittedRating < 1 || submittedRating > 5) {
      setRatingError("Choose a rating from 1 to 5 stars.");
      return;
    }

    setPhoneError("");
    setRatingError("");
    const message = [
      "Hello Northline Dental Clinic, I would like to share my story for review.",
      "",
      `Name: ${name}`,
      `Phone: ${senderPhone}`,
      `Treatment or service: ${treatment}`,
      "",
      `Rating: ${submittedRating}/5`,
      "",
      `Experience:\n${story}`,
    ].join("\n");
    const whatsappUrl = waLink(clinicPhone, message);
    const whatsAppTab = window.open("about:blank", "_blank");

    if (whatsAppTab) {
      whatsAppTab.opener = null;
      whatsAppTab.location.href = whatsappUrl;
    }
    setWhatsAppFallbackUrl(whatsAppTab ? null : whatsappUrl);
    setMessagePrepared(true);
  }

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location">
            <span aria-hidden="true" /> {isAr ? "تجارب مرضى موثقة" : "Verified Patient Journeys"}
          </p>
          <h1 id="page-title">{isAr ? "أصوات المرضى، رعاية حقيقية." : "Patient voices, genuine care."}</h1>
          <p className="hero-description">
            {isAr
              ? "اكتشف آراء مرضانا الحقيقية حول علاجاتنا الشفافة، وأسلوبنا المريح، وتقديراتنا الواضحة."
              : "Discover real patient perspectives on our transparent treatments, comfortable chairside manner, and clear estimates."}
          </p>
        </div>
        <PageHeroVisual src="/images/hero-testimonials.jpg" />
      </section>

      {/* Trust Highlights Strip */}
      <section className="testimonials-trust-strip" aria-label={isAr ? "أبرز مؤشرات رضا المرضى" : "Patient Satisfaction Highlights"}>
        <div className="trust-strip-inner">
          <div className="trust-stat-item">
            <span className="trust-stat-number">4.9 / 5</span>
            <div className="trust-stat-meta">
              <span className="trust-stars-row" aria-hidden="true">★★★★★</span>
              <span className="trust-stat-label">{isAr ? "متوسط الرضا" : "Average Satisfaction"}</span>
            </div>
          </div>
          <div className="trust-divider" aria-hidden="true" />
          <div className="trust-stat-item">
            <span className="trust-stat-number">1,240+</span>
            <div className="trust-stat-meta">
              <span className="trust-stat-highlight">{isAr ? "مريض تمت رعايتهم" : "Patients Cared For"}</span>
              <a
                href={googleMapsSearchUrl("Riyadh, Saudi Arabia")}
                target="_blank"
                rel="noopener noreferrer"
                className="trust-stat-label"
              >
                {isAr ? "في مختلف أحياء الرياض" : "Across Riyadh Districts"}
              </a>
            </div>
          </div>
          <div className="trust-divider" aria-hidden="true" />
          <div className="trust-stat-item">
            <span className="trust-stat-number">100%</span>
            <div className="trust-stat-meta">
              <span className="trust-stat-highlight">{isAr ? "تقديرات مكتوبة" : "Written Estimates"}</span>
              <span className="trust-stat-label">{isAr ? "قبل بدء أي إجراء" : "Before Any Procedure Starts"}</span>
            </div>
          </div>
          <div className="trust-divider" aria-hidden="true" />
          <div className="trust-cta-wrap">
            <button
              onClick={() => setShowShareModal(true)}
              className="button button-primary trust-share-btn"
              type="button"
            >
              {isAr ? "شارك قصتك +" : "Share your story +"}
            </button>
          </div>
        </div>
      </section>

      {/* Main Testimonial Hub */}
      <section className="testimonials-section section-wrap" aria-labelledby="testimonials-title">
        <div className="section-intro">
          <div>
            <p className="section-label">{isAr ? "أصوات المرضى" : "Patient Voices"}</p>
            <h2 id="testimonials-title">{isAr ? "تجارب يشاركها مجتمعنا." : "Experiences shared by our community."}</h2>
          </div>
          <p className="section-description">
            {isAr
              ? "صفِّ حسب التخصص لترى كيف عاش المرضى تجربتهم من زيارات الأطفال اللطيفة إلى ترميم الابتسامة."
              : "Filter by specialty to see how patients experienced treatments from gentle paediatric visits to smile restorations."}
          </p>
        </div>

        {/* Category Pills Bar */}
        <div className="testimonial-filter-bar" role="tablist" aria-label={isAr ? "تصفية الشهادات حسب التخصص" : "Filter testimonials by specialty"}>
          {categories.map((cat) => {
            const arCatLabels: Record<string, string> = {
              all: "جميع التجارب",
              general: "طب الأسنان العام",
              pediatric: "رعاية الأطفال",
              restorative: "الترميم",
              cosmetic: "تجميل الابتسامة",
            };
            return (
            <button
              key={cat.id}
              role="tab"
              aria-selected={selectedCategory === cat.id}
              className={`filter-pill ${selectedCategory === cat.id ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat.id)}
              type="button"
            >
              <span>{isAr ? arCatLabels[cat.id] ?? cat.label : cat.label}</span>
              <span className="filter-pill-count">
                {cat.id === "all"
                  ? testimonials.length
                  : testimonials.filter((t) => t.category === cat.id).length}
              </span>
            </button>
          );
          })}
        </div>

        {/* Cards Grid */}
        <div className="testimonial-grid">
          {filteredTestimonials.map((t, index) => (
            <article
              className="testimonial-card animate-fade-in-up"
              key={t.id}
              style={{
                animationDelay: `${(index + 1) * 80}ms`,
                borderTopColor: t.accentHue,
              }}
            >
              <div className="testimonial-card-header">
                <div
                  className="patient-avatar"
                  style={{
                    backgroundColor: t.avatarColor,
                    color: t.accentHue,
                  }}
                  aria-hidden="true"
                >
                  {t.initials}
                </div>
                <div className="patient-header-info">
                  <div className="patient-name-row">
                    <strong>{t.name}</strong>
                    {t.verified && (
                      <span className="verified-badge" title={isAr ? "علاج موثق" : "Verified Treatment"}>
                        <svg viewBox="0 0 16 16" fill="currentColor" className="verified-check" aria-hidden="true">
                          <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0Zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z" />
                        </svg>
                        {isAr ? "موثق" : "Verified"}
                      </span>
                    )}
                  </div>
                  <span className="patient-treatment-label">{t.treatment}</span>
                </div>
              </div>

              <div className="testimonial-stars-bar">
                <div className="testimonial-stars" aria-label={`Rated ${t.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span key={star} aria-hidden="true" className={star <= t.rating ? "star-gold" : "star-empty"}>
                      ★
                    </span>
                  ))}
                </div>
                <span className="testimonial-date">{t.date}</span>
              </div>

              <blockquote>
                &ldquo;{t.quote}&rdquo;
              </blockquote>

              <div className="testimonial-pill-tag">
                <span className="pill-dot" style={{ backgroundColor: t.accentHue }} aria-hidden="true" />
                <span>{t.highlightTag}</span>
              </div>

              <div className="testimonial-footer-meta">
                <div className="doctor-tag">
                  <span className="doctor-tag-label">{isAr ? "بإشراف:" : "Care by:"}</span>
                  <span className="doctor-tag-name">{t.doctorSeen}</span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Onboarding Guide Box for First-time Patients */}
        <div className="first-visit-guide-box">
          <div className="guide-header">
            <div className="guide-badge">
              <span className="guide-dot" aria-hidden="true" />
              {isAr ? "أول زيارة لك في نورث لاين؟" : "First Time at Northline?"}
            </div>
            <h3>{isAr ? "كيف تبدو رحلتك معنا" : "What your journey looks like with us"}</h3>
            <p>{isAr ? "نؤمن بأن راحة البال تبدأ بمعرفة كل خطوة قبل الجلوس على كرسي العلاج." : "We believe peace of mind comes from knowing each step before sitting in the chair."}</p>
          </div>

          <div className="guide-steps-grid">
            <div className="guide-step">
              <span className="guide-step-num">01</span>
              <h4>{isAr ? "الاستماع والاستشارة" : "Listen & Consultation"}</h4>
              <p>{isAr ? "نراجع تاريخك الطبي ومخاوفك الأساسية وتفضيلات راحتك دون استعجال." : "We review your dental history, primary concerns, and comfort preferences without rushing."}</p>
            </div>
            <div className="guide-step">
              <span className="guide-step-num">02</span>
              <h4>{isAr ? "التشخيص البصري" : "Visual Diagnostics"}</h4>
              <p>{isAr ? "تصوير عالي الدقة لتشاهد تماماً ما يراه الطبيب على الشاشات بجانب الكرسي." : "High-resolution imaging so you can see exactly what the dentist sees on chairside displays."}</p>
            </div>
            <div className="guide-step">
              <span className="guide-step-num">03</span>
              <h4>{isAr ? "عرض سعر شفاف" : "Transparent Quote"}</h4>
              <p>{isAr ? "تحصل على خيارات علاج واضحة وتقديرات أسعار مكتوبة قبل بدء أي إجراء." : "Receive clear treatment choices and written pricing estimates before any procedure begins."}</p>
            </div>
            <div className="guide-step">
              <span className="guide-step-num">04</span>
              <h4>{isAr ? "علاج لطيف" : "Gentle Treatment"}</h4>
              <p>{isAr ? "تقنيات حديثة تركز على الحفاظ على الأسنان والراحة والرعاية الوقائية المستمرة." : "Modern techniques focused on preservation, comfort, and ongoing preventative care."}</p>
            </div>
          </div>

          <div className="guide-footer-action">
            <Link href="/contact" className="button button-primary">
              {isAr ? "احجز زيارتك الأولى ←" : "Schedule your first visit →"}
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive Modal for Submitting Feedback */}
      {showShareModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="share-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="share-title">{isAr ? "شارك تجربتك في العيادة" : "Share Your Clinic Experience"}</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeShareModal}
                aria-label={isAr ? "إغلاق النافذة" : "Close dialog"}
              >
                ✕
              </button>
            </div>

            {messagePrepared ? (
              <div className="modal-success">
                <span className="success-icon" aria-hidden="true">✓</span>
                <h4>{isAr ? "رسالتك جاهزة في واتساب" : "Your message is ready in WhatsApp"}</h4>
                <p>
                  {isAr
                    ? "راجع الرسالة واضغط إرسال في واتساب لمشاركة قصتك مع العيادة. يراجع فريقنا المشاركات قبل النشر."
                    : "Review the message and tap Send in WhatsApp to share your story with the clinic. Our team reviews submissions before publishing."}
                </p>
                <div className="modal-actions modal-success-actions">
                  {whatsAppFallbackUrl && (
                    <a
                      className="button button-primary"
                      href={whatsAppFallbackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {isAr ? "افتح واتساب لإرسال قصتك" : "Open WhatsApp to send your story"}
                    </a>
                  )}
                  <button
                    type="button"
                    className={`button ${whatsAppFallbackUrl ? "button-secondary" : "button-primary"}`}
                    onClick={closeShareModal}
                  >
                    {whatsAppFallbackUrl ? (isAr ? "إغلاق" : "Close") : (isAr ? "تم" : "Done")}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleShareSubmit} className="modal-form">
                <p className="modal-desc">
                  {isAr
                    ? "لن يتم إرسال قصتك تلقائياً. سيفتح الإرسال تطبيق واتساب مع بياناتك وقصتك جاهزة للمراجعة."
                    : "Your story is not sent automatically. Submitting opens WhatsApp with your contact details and story ready for you to review."}
                </p>
                <div className="field">
                  <label htmlFor="fb-name">{isAr ? "الاسم الكامل" : "Your Full Name"}</label>
                  <input id="fb-name" name="name" type="text" placeholder={isAr ? "مثال: سارة الحسن" : "e.g. Sara Al-Hassan"} autoComplete="name" required />
                </div>
                <div className="field">
                  <label htmlFor="fb-phone">{isAr ? "رقم الهاتف (شاملاً رمز الدولة)" : "Your Phone Number (include country code)"}</label>
                  <input
                    id="fb-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder={isAr ? "أدخل رمز الدولة" : "Include country code"}
                    maxLength={32}
                    aria-invalid={phoneError ? true : undefined}
                    aria-describedby={phoneError ? "fb-phone-error" : undefined}
                    onChange={() => setPhoneError("")}
                    required
                  />
                  {phoneError && <p id="fb-phone-error" className="share-phone-error" role="alert">{phoneError}</p>}
                </div>
                <div className="field">
                  <label htmlFor="fb-treatment">{isAr ? "العلاج أو الخدمة" : "Treatment or Service"}</label>
                  <input id="fb-treatment" name="treatment" type="text" placeholder={isAr ? "مثال: تنظيف الأسنان الوقائي" : "e.g. Preventative Teeth Cleaning"} required />
                </div>
                <fieldset className="feedback-rating">
                  <legend>{isAr ? "تقييمك" : "Your rating"}</legend>
                  <div className="feedback-rating-options">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <label
                        key={value}
                        className={`feedback-rating-star${rating >= value ? " is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="rating"
                          value={value}
                          checked={rating === value}
                          aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                          aria-describedby={ratingError ? "feedback-rating-error" : "feedback-rating-value"}
                          onChange={() => {
                            setRating(value);
                            setRatingError("");
                          }}
                          required
                        />
                        <span aria-hidden="true">★</span>
                      </label>
                    ))}
                  </div>
                  <p id="feedback-rating-value" className="feedback-rating-value" aria-live="polite">
                    {rating
                      ? isAr ? `تم اختيار ${rating} من 5 نجوم` : `${rating} out of 5 stars selected`
                      : isAr ? "اختر من 1 إلى 5 نجوم" : "Choose from 1 to 5 stars"}
                  </p>
                  {ratingError && <p id="feedback-rating-error" className="feedback-rating-error" role="alert">{ratingError}</p>}
                </fieldset>
                <div className="field">
                  <label htmlFor="fb-quote">{isAr ? "تجربتك" : "Your Experience"}</label>
                  <textarea id="fb-quote" name="story" rows={4} placeholder={isAr ? "كيف كان التواصل والراحة والوضوح؟" : "How was the communication, comfort, and transparency?"} required />
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={closeShareModal}
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </button>
                  <button type="submit" className="button button-primary">
                    {isAr ? "المتابعة إلى واتساب" : "Continue to WhatsApp"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
