"use client";

import { useState } from "react";
import Link from "next/link";
import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import { ArrowUpRight } from "@/components/icons";
import { usePublicLocale } from "@/components/public/public-locale-provider";

interface ServiceItem {
  number: string;
  category: "all" | "preventive" | "restorative" | "cosmetic" | "specialized";
  categoryLabel: string;
  title: string;
  description: string;
  duration: string;
  keyBenefits: string[];
  accentHue: string;
  badgeBg: string;
  popular?: boolean;
}

const services: ServiceItem[] = [
  {
    number: "01",
    category: "preventive",
    categoryLabel: "Preventive",
    title: "Preventive Dentistry & Check-ups",
    description: "Digital intraoral scanning, proactive dental examinations, and personalized hygiene regimens designed to prevent disease before it begins.",
    duration: "30–45 min",
    keyBenefits: ["Oral health baseline", "Cancer screening", "Airflow stain removal"],
    accentHue: "oklch(48% 0.12 185)",
    badgeBg: "oklch(91% 0.05 185)",
    popular: true,
  },
  {
    number: "02",
    category: "restorative",
    categoryLabel: "Restorative",
    title: "Biomimetic Restorations & Fillings",
    description: "Layered composite resin and ceramic restorations that bond intimately to natural tooth enamel, restoring anatomical function without removing healthy tooth structure.",
    duration: "45–90 min",
    keyBenefits: ["Tooth-colored ceramic matching", "Micro-invasive preparation", "Durable masticatory load"],
    accentHue: "oklch(46% 0.13 150)",
    badgeBg: "oklch(92% 0.05 145)",
    popular: true,
  },
  {
    number: "03",
    category: "cosmetic",
    categoryLabel: "Cosmetic",
    title: "Cosmetic & Smile Enhancement",
    description: "In-chair laser brightening, custom take-home whitening, and conservative porcelain veneers crafted to complement your natural facial aesthetics.",
    duration: "45–90 min",
    keyBenefits: ["Digital smile preview", "Minimal tooth reduction", "Enamel-safe whitening"],
    accentHue: "oklch(50% 0.13 280)",
    badgeBg: "oklch(93% 0.05 280)",
  },
  {
    number: "04",
    category: "specialized",
    categoryLabel: "Emergency",
    title: "Urgent & Same-Day Emergency Care",
    description: "Immediate triage for severe toothaches, chipped or knocked-out teeth, and unexpected swelling. Focused first on compassionate pain relief.",
    duration: "30–60 min",
    keyBenefits: ["Priority booking", "Immediate pain relief", "Sedative dressings"],
    accentHue: "oklch(52% 0.15 25)",
    badgeBg: "oklch(91% 0.06 25)",
    popular: true,
  },
  {
    number: "05",
    category: "preventive",
    categoryLabel: "Periodontal",
    title: "Gum Therapy & Periodontal Care",
    description: "Ultrasonic sub-gingival debridement and biofilm therapy to resolve bleeding, halt bone recession, and stabilize tooth foundations.",
    duration: "30–60 min",
    keyBenefits: ["Deep pocket therapy", "Bacterial biofilm control", "Pocket reduction plans"],
    accentHue: "oklch(46% 0.12 215)",
    badgeBg: "oklch(92% 0.05 215)",
  },
  {
    number: "06",
    category: "restorative",
    categoryLabel: "Endodontics",
    title: "Gentle Endodontic Therapy (Root Canal)",
    description: "Modern rotary instrument disinfection to calm infected tooth roots, eliminating pain and allowing you to preserve your natural tooth.",
    duration: "60–90 min",
    keyBenefits: ["Preserves natural root", "High-precision apex locator", "Bacterial seal"],
    accentHue: "oklch(48% 0.13 45)",
    badgeBg: "oklch(92% 0.06 50)",
  },
  {
    number: "07",
    category: "specialized",
    categoryLabel: "Paediatric",
    title: "Paediatric & Children's Dentistry",
    description: "Gentle, sensory-friendly visits for infants, toddlers, and young teens. We foster trust and confidence so dental visits become second nature.",
    duration: "30–45 min",
    keyBenefits: ["Fissure sealants", "Cavity risk assessment", "Calm sensory atmosphere"],
    accentHue: "oklch(56% 0.14 55)",
    badgeBg: "oklch(92% 0.06 60)",
  },
  {
    number: "08",
    category: "restorative",
    categoryLabel: "Prosthodontics",
    title: "Tooth Replacement & Implant Planning",
    description: "From single-tooth zirconia crowns and fixed bridges to digital implant planning for long-term functional and aesthetic smile restoration.",
    duration: "45–90 min",
    keyBenefits: ["3D digital impressions", "Natural bite balance", "Biocompatible materials"],
    accentHue: "oklch(45% 0.12 185)",
    badgeBg: "oklch(91% 0.05 185)",
  },
  {
    number: "09",
    category: "cosmetic",
    categoryLabel: "Orthodontics",
    title: "Orthodontic & Clear Aligner Consultation",
    description: "Comprehensive bite assessment and digital 3D teeth alignment mapping using discreet, comfortable clear aligner systems.",
    duration: "30–45 min",
    keyBenefits: ["Bite correction", "Virtual treatment timeline", "Removable aligners"],
    accentHue: "oklch(49% 0.13 310)",
    badgeBg: "oklch(93% 0.05 310)",
  },
  {
    number: "10",
    category: "specialized",
    categoryLabel: "Surgery",
    title: "Oral Surgery & Wisdom Tooth Care",
    description: "Atraumatic tooth removal and minor oral surgical procedures conducted with gentle anaesthesia and step-by-step recovery monitoring.",
    duration: "30–60 min",
    keyBenefits: ["Atraumatic technique", "Detailed home recovery guide", "Post-op check-in"],
    accentHue: "oklch(48% 0.12 15)",
    badgeBg: "oklch(92% 0.05 20)",
  },
];

const serviceCategories = [
  { id: "all", label: "All Treatments" },
  { id: "preventive", label: "Preventive & Hygiene" },
  { id: "restorative", label: "Restorative & Root Canal" },
  { id: "cosmetic", label: "Cosmetic & Aligners" },
  { id: "specialized", label: "Paediatric & Surgery" },
];

export default function Services({ showPricelist }: { showPricelist: boolean }) {
  const { isAr } = usePublicLocale();
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const localizedCategories = isAr
    ? [
        { id: "all", label: "الكل" },
        { id: "preventive", label: "الوقاية والتنظيف" },
        { id: "restorative", label: "الترميم وعلاج الجذور" },
        { id: "cosmetic", label: "التجميل والتقويم" },
        { id: "specialized", label: "الأطفال والجراحة" },
      ]
    : serviceCategories;

  const localizedServices = isAr
    ? services.map((s) => {
        const arMap: Record<string, { categoryLabel: string; title: string; description: string; duration: string; keyBenefits: string[] }> = {
          "01": {
            categoryLabel: "وقائي",
            title: "طب الأسنان الوقائي والفحوصات",
            description: "فحص رقمي داخل الفم، كشف مبكر شامل، وبرامج عناية شخصية للحفاظ على صحة فمك قبل ظهور المشكلات.",
            duration: "30–45 دقيقة",
            keyBenefits: ["تقييم شامل لصحة الفم", "فحص مبكر للأنسجة", "إزالة التصبغات بتقنية Airflow"],
          },
          "02": {
            categoryLabel: "ترميمي",
            title: "الترميمات والحشوات التجميلية",
            description: "حشوات كمبوزيت وخزف متعددة الطبقات تلتصق بمينا السن الطبيعي لاستعادة الوظيفة دون إزالة أنسجة سليمة.",
            duration: "45–90 دقيقة",
            keyBenefits: ["مطابقة لون السن الطبيعي", "تحضير دقيق محافظ", "متانة عالية للمضغ"],
          },
          "03": {
            categoryLabel: "تجميلي",
            title: "تجميل الأسنان وتحسين الابتسامة",
            description: "تبييض بالليزر داخل العيادة، قوالب تبييض منزلية، وعدسات خزفية محافظة مصممة لتناسب ملامح وجهك.",
            duration: "45–90 دقيقة",
            keyBenefits: ["معاينة رقمية للابتسامة", "أقل قدر من برد الأسنان", "تبييض آمن على المينا"],
          },
          "04": {
            categoryLabel: "طوارئ",
            title: "رعاية الطوارئ العاجلة في نفس اليوم",
            description: "فرز فوري لآلام الأسنان الشديدة، الكسور أو سقوط الأسنان، والتورم المفاجئ مع التركيز أولاً على تخفيف الألم برفق.",
            duration: "30–60 دقيقة",
            keyBenefits: ["أولوية في الحجز", "تخفيف فوري للألم", "ضمادات مهدئة"],
          },
          "05": {
            categoryLabel: "اللثة",
            title: "علاج اللثة والرعاية اللثوية",
            description: "تنظيف عميق بالموجات فوق الصوتية وعلاج البكتيريا لإيقاف النزيف وحماية العظم وتثبيت الأسنان.",
            duration: "30–60 دقيقة",
            keyBenefits: ["علاج الجيوب اللثوية", "التحكم بالبكتيريا", "خطط تقليل الجيوب"],
          },
          "06": {
            categoryLabel: "علاج الجذور",
            title: "علاج الجذور اللطيف (سحب العصب)",
            description: "تطهير حديث بأدوات دوارة دقيقة لتهدئة جذور الأسنان المصابة، وإزالة الألم، والحفاظ على سنك الطبيعي.",
            duration: "60–90 دقيقة",
            keyBenefits: ["الحفاظ على الجذر الطبيعي", "جهاز قياس دقيق للجذر", "إغلاق محكم ضد البكتيريا"],
          },
          "07": {
            categoryLabel: "أطفال",
            title: "طب أسنان الأطفال",
            description: "زيارات لطيفة ومريحة للرضع والأطفال والمراهقين لبناء الثقة وجعل زيارة طبيب الأسنان تجربة إيجابية.",
            duration: "30–45 دقيقة",
            keyBenefits: ["حشوات وقائية للشقوق", "تقييم خطر التسوس", "أجواء هادئة ومريحة"],
          },
          "08": {
            categoryLabel: "تعويضات",
            title: "تعويض الأسنان وتخطيط الزراعة",
            description: "من تيجان الزيركون والجسور الثابتة إلى التخطيط الرقمي لزراعة الأسنان لاستعادة الوظيفة والابتسامة على المدى الطويل.",
            duration: "45–90 دقيقة",
            keyBenefits: ["طبعات رقمية ثلاثية الأبعاد", "توازن إطباق طبيعي", "مواد متوافقة حيوياً"],
          },
          "09": {
            categoryLabel: "تقويم",
            title: "استشارة التقويم والمقوّم الشفاف",
            description: "تقييم شامل للإطباق وتخطيط رقمي ثلاثي الأبعاد لصفّ الأسنان باستخدام أنظمة التقويم الشفاف المريحة.",
            duration: "30–45 دقيقة",
            keyBenefits: ["تصحيح الإطباق", "خطة زمنية افتراضية", "قوالب قابلة للإزالة"],
          },
          "10": {
            categoryLabel: "جراحة",
            title: "جراحة الفم وضروس العقل",
            description: "خلع لطيف للأسنان وإجراءات جراحية بسيطة تحت تخدير مريح مع متابعة دقيقة للتعافي.",
            duration: "30–60 دقيقة",
            keyBenefits: ["تقنية لطيفة دون رضّ", "دليل تعافٍ منزلي مفصل", "متابعة بعد الإجراء"],
          },
        };
        const m = arMap[s.number];
        return m ? { ...s, ...m } : s;
      })
    : services;

  const filteredServices = localizedServices.filter(
    (s) => activeCategory === "all" || s.category === activeCategory
  );

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location">
            <span aria-hidden="true" /> {isAr ? "نطاق الرعاية السريرية" : "Clinical Care Spectrum"}
          </p>
          <h1 id="page-title">{isAr ? "رعاية شاملة، مصممة حولك." : "Comprehensive care, shaped around you."}</h1>
          <p className="hero-description">
            {isAr
              ? "استكشف تخصصاتنا السريرية. يُقدَّم كل علاج بأحدث الأدوات، وتقنيات محافظة، وشفافية كاملة."
              : "Explore our clinical disciplines. Every treatment is delivered with modern instrumentation, conservative techniques, and full transparency."}
          </p>
        </div>
        <PageHeroVisual src="/images/hero-services.jpg" />
      </section>

      {/* Services Care Standard Strip */}
      <section className="services-standard-strip" aria-label={isAr ? "معاييرنا السريرية" : "Our Clinical Standard"}>
        <div className="standards-grid">
          <div className="standard-card">
            <span className="standard-icon" aria-hidden="true">💎</span>
            <div className="standard-copy">
              <strong>{isAr ? "فلسفة محافظة" : "Biomimetic Philosophy"}</strong>
              <span>{isAr ? "الحفاظ على المينا والأنسجة الطبيعية أولاً" : "Preserving natural healthy enamel and tissue first"}</span>
            </div>
          </div>
          <div className="standard-card">
            <span className="standard-icon" aria-hidden="true">📷</span>
            <div className="standard-copy">
              <strong>{isAr ? "تصوير رقمي عالي الدقة" : "High-Def Digital Imaging"}</strong>
              <span>{isAr ? "شاشات بجانب الكرسي لتشاهد ما نراه" : "Chairside visual screens so you see what we see"}</span>
            </div>
          </div>
          <div className="standard-card">
            <span className="standard-icon" aria-hidden="true">📋</span>
            <div className="standard-copy">
              <strong>{isAr ? "تقديرات مفصّلة" : "Itemized Estimates"}</strong>
              <span>{isAr ? "تفصيل مكتوب وواضح قبل بدء الإجراءات" : "Clear written breakdown before procedures begin"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="services-section section-wrap animate-fade-in-up delay-300" aria-labelledby="services-title">
        <div className="section-intro">
          <div>
            <p className="section-label">{isAr ? "خدماتنا" : "Our services"}</p>
            <h2 id="services-title">{isAr ? "رعاية مصممة حول احتياجاتك." : "Care shaped around your needs."}</h2>
          </div>
          <p className="section-description">
            {isAr
              ? "اختر تخصصاً لاستكشاف العلاجات ومدة الزيارة المعتادة والفوائد السريرية."
              : "Select a specialty to explore treatments, typical visit durations, and key clinical benefits."}
          </p>
        </div>

        {/* Filter Category Tabs */}
        <div className="services-filter-bar" role="tablist" aria-label={isAr ? "تصفية الخدمات السريرية" : "Filter clinical services"}>
          {localizedCategories.map((cat) => (
            <button
              key={cat.id}
              role="tab"
              aria-selected={activeCategory === cat.id}
              className={`filter-pill ${activeCategory === cat.id ? "active" : ""}`}
              onClick={() => setActiveCategory(cat.id)}
              type="button"
            >
              <span>{cat.label}</span>
              <span className="filter-pill-count">
                {cat.id === "all"
                  ? localizedServices.length
                  : localizedServices.filter((s) => s.category === cat.id).length}
              </span>
            </button>
          ))}
        </div>

        {/* Services Grid */}
        <div className="service-grid">
          {filteredServices.map((service) => (
            <article
              className="service-card animate-fade-in-up"
              key={service.number}
              style={{ borderTopColor: service.accentHue }}
            >
              <div className="service-card-top">
                <div className="service-header">
                  <span
                    className="service-number-pill"
                    style={{
                      backgroundColor: service.badgeBg,
                      color: service.accentHue,
                    }}
                  >
                    {service.number}
                  </span>
                  <span className="service-category-tag">{service.categoryLabel}</span>
                  {service.popular && (
                    <span className="service-popular-badge">{isAr ? "الأكثر طلباً" : "Popular"}</span>
                  )}
                </div>
                <h3>{service.title}</h3>
              </div>

              <p className="service-desc">{service.description}</p>

              <div className="service-benefits-list">
                <span className="benefits-label">{isAr ? "ماذا تتوقع:" : "What to expect:"}</span>
                <ul>
                  {service.keyBenefits.map((b) => (
                    <li key={b}>
                      <span className="benefit-dot" style={{ backgroundColor: service.accentHue }} aria-hidden="true" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="service-meta">
                <div className="service-duration-badge">
                  <span className="clock-icon" aria-hidden="true">⏱</span>
                  <span>{service.duration}</span>
                </div>
                <Link
                  href={`/contact?service=${encodeURIComponent(service.title)}`}
                  className="button-link service-action-link"
                >
                  {isAr ? "استشارة" : "Consultation"} <ArrowUpRight strokeWidth={1.8} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Consult CTA Section */}
      <section className="cta-section section-wrap animate-fade-in-up delay-400" aria-labelledby="cta-title">
        <div className="cta-card">
          <div className="cta-copy">
            <span className="cta-badge">{isAr ? "هل تحتاج نصيحة؟" : "Need Advice?"}</span>
            <h2 id="cta-title">{isAr ? "لست متأكداً أي رعاية تناسب ابتسامتك؟" : "Not sure which care is right for your smile?"}</h2>
            <p>
              {isAr
                ? "احجز استشارة هادئة. يراجع أطباؤنا صحة أسنانك، ويستمعون لمخاوفك، ويوضحون لك الخيارات المتاحة."
                : "Book an unhurried consultation. Our clinicians review your dental health, listen to your concerns, and outline clear choices."}
            </p>
          </div>
          <div className="cta-buttons">
            <Link href="/contact" className="button button-primary">
              {isAr ? "احجز استشارة" : "Book consultation"} <ArrowUpRight strokeWidth={1.8} />
            </Link>
            {showPricelist && (
              <Link href="/team" className="button button-outline">
                {isAr ? "تعرّف على أطبائنا ←" : "View our Doctors →"}
              </Link>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
