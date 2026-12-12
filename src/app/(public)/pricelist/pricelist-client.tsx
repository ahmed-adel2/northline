"use client";

import { useState } from "react";
import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import { useScrollEdge } from "@/lib/use-scroll-edge";
import Link from "next/link";
import { usePublicLocale } from "@/components/public/public-locale-provider";

interface PriceItem {
  id: string;
  category: string;
  categoryId: "all" | "diagnostic" | "preventive" | "restorative" | "cosmetic" | "emergency";
  item: string;
  description: string;
  price: string;
  priceNum: number;
  duration: string;
  includes: string;
  popular?: boolean;
}

const priceItems: PriceItem[] = [
  {
    id: "p1",
    category: "Examination & Diagnostics",
    categoryId: "diagnostic",
    item: "Comprehensive New Patient Consultation",
    description: "Detailed dental history review, oral cancer screening, full visual examination, and written treatment plan.",
    price: "EGP 200",
    priceNum: 200,
    duration: "30 min",
    includes: "Intraoral photos & consultation breakdown",
    popular: true,
  },
  {
    id: "p2",
    category: "Examination & Diagnostics",
    categoryId: "diagnostic",
    item: "Routine Periodic Check-up",
    description: "Maintenance assessment for existing patients to check gum health, restorations, and early enamel wear.",
    price: "EGP 150",
    priceNum: 150,
    duration: "20 min",
    includes: "Visual assessment & hygiene recommendations",
  },
  {
    id: "p3",
    category: "Examination & Diagnostics",
    categoryId: "diagnostic",
    item: "Digital Bitewing / Periapical X-Ray",
    description: "Low-radiation high-definition digital sensor imaging for sub-gingival and interproximal diagnostics.",
    price: "EGP 80",
    priceNum: 80,
    duration: "5 min",
    includes: "Chairside screen review & digital copy",
  },
  {
    id: "p4",
    category: "Preventive Care",
    categoryId: "preventive",
    item: "Ultrasonic Scaling & Airflow Polish",
    description: "Gentle removal of tartar, bacterial plaque, and superficial tea/coffee stains with fluoride application.",
    price: "EGP 350",
    priceNum: 350,
    duration: "45 min",
    includes: "Tartar debridement & enamel protective polish",
    popular: true,
  },
  {
    id: "p5",
    category: "Preventive Care",
    categoryId: "preventive",
    item: "High-Strength Enamel Fluoride Treatment",
    description: "Topical medical-grade fluoride varnish application to strengthen sensitive teeth and prevent decay.",
    price: "EGP 120",
    priceNum: 120,
    duration: "15 min",
    includes: "Enamel desensitization barrier",
  },
  {
    id: "p6",
    category: "Restorative Dentistry",
    categoryId: "restorative",
    item: "Single-Surface Composite Filling",
    description: "Colour-matched bioceramic resin layered to restore minor cavities with invisible, durable margins.",
    price: "EGP 450",
    priceNum: 450,
    duration: "45 min",
    includes: "Local anaesthesia & shade matching",
  },
  {
    id: "p7",
    category: "Restorative Dentistry",
    categoryId: "restorative",
    item: "Multi-Surface Composite Restoration",
    description: "Complex structural buildup for deeper fissures and extensive interdental decay.",
    price: "EGP 650",
    priceNum: 650,
    duration: "60 min",
    includes: "Cusp reconstruction & bite balancing",
  },
  {
    id: "p8",
    category: "Restorative Dentistry",
    categoryId: "restorative",
    item: "Monolithic Zirconia / E-max Porcelain Crown",
    description: "Precision-milled ceramic crown providing natural aesthetics and durable functional chewing load.",
    price: "EGP 1,800",
    priceNum: 1800,
    duration: "2 visits",
    includes: "Digital intraoral scan & temporary crown",
    popular: true,
  },
  {
    id: "p9",
    category: "Smile Care & Aesthetics",
    categoryId: "cosmetic",
    item: "Professional Take-Home Whitening Kit",
    description: "Custom laboratory-crafted trays with dentist-dispensed carbamide peroxide whitening gels.",
    price: "EGP 900",
    priceNum: 900,
    duration: "2 weeks",
    includes: "Custom upper/lower trays & 4 gel syringes",
  },
  {
    id: "p10",
    category: "Smile Care & Aesthetics",
    categoryId: "cosmetic",
    item: "In-Chair Laser Smile Lightening",
    description: "Immediate single-visit shade lift using protective gum dam barriers and light-activated peroxide.",
    price: "EGP 1,500",
    priceNum: 1500,
    duration: "90 min",
    includes: "Post-bleach remineralizing treatment",
  },
  {
    id: "p11",
    category: "Emergency Care",
    categoryId: "emergency",
    item: "Same-Day Emergency Relief Appointment",
    description: "Immediate assessment and emergency intervention for acute toothache, trauma, or swelling.",
    price: "EGP 300",
    priceNum: 300,
    duration: "30 min",
    includes: "Diagnostic check, pain relief & temporary plan",
  },
  {
    id: "p12",
    category: "Emergency Care",
    categoryId: "emergency",
    item: "Emergency Temporary Restoration / Sedative Dressing",
    description: "Sedative protective filling placed to soothe an inflamed pulp or stabilize a fractured cusp.",
    price: "EGP 250",
    priceNum: 250,
    duration: "30 min",
    includes: "Pulp-calming medication & sealing",
  },
];

const filterTabs = [
  { id: "all", label: "All Treatments" },
  { id: "diagnostic", label: "Diagnostic" },
  { id: "preventive", label: "Preventive" },
  { id: "restorative", label: "Restorative" },
  { id: "cosmetic", label: "Smile & Whitening" },
  { id: "emergency", label: "Emergency" },
];

export default function Pricelist() {
  const { isAr } = usePublicLocale();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const localizedTabs = isAr
    ? [
        { id: "all", label: "كل الإجراءات" },
        { id: "diagnostic", label: "الفحص والتشخيص" },
        { id: "preventive", label: "الرعاية الوقائية" },
        { id: "restorative", label: "الترميم" },
        { id: "cosmetic", label: "التجميل" },
        { id: "emergency", label: "الطوارئ" },
      ]
    : filterTabs;

  const arPriceMap: Record<string, { category: string; item: string; description: string; duration: string; includes: string }> = {
    p1: { category: "الفحص والتشخيص", item: "استشارة شاملة للمريض الجديد", description: "مراجعة مفصلة للتاريخ الطبي، فحص شامل للفم، وخطة علاج مكتوبة.", duration: "30 دقيقة", includes: "صور داخل الفم وتفصيل الاستشارة" },
    p2: { category: "الفحص والتشخيص", item: "فحص دوري روتيني", description: "تقييم دوري لصحة اللثة والحشوات وتآكل المينا المبكر.", duration: "20 دقيقة", includes: "تقييم سريري وإرشادات العناية" },
    p3: { category: "الفحص والتشخيص", item: "أشعة رقمية للأسنان", description: "تصوير رقمي منخفض الإشعاع عالي الدقة لتشخيص الجذور وما بين الأسنان.", duration: "5 دقائق", includes: "مراجعة على الشاشة ونسخة رقمية" },
    p4: { category: "الرعاية الوقائية", item: "تنظيف وتلميع الأسنان وإزالة الجير", description: "إزالة الجير بالموجات فوق الصوتية وتلميع وتنظيف بالهواء.", duration: "40 دقيقة", includes: "إزالة التصبغات وحماية بالفلورايد" },
    p5: { category: "الرعاية الوقائية", item: "علاج عميق للثة", description: "تنظيف عميق تحت اللثة لعلاج التهابات اللثة والجيوب اللثوية.", duration: "45 دقيقة", includes: "تخدير موضعي وجل مهدئ للثة" },
    p6: { category: "الترميم", item: "حشو تجميلي بلون السن", description: "حشو كمبوزيت عالي المتانة مطابق للون السن الطبيعي.", duration: "45 دقيقة", includes: "عزل مطاطي وتلميع نهائي" },
    p7: { category: "الترميم", item: "علاج جذور الأسنان (سحب العصب)", description: "تطهير وحشو قنوات الجذر بأدوات دوارة حديثة للحفاظ على السن.", duration: "60 دقيقة", includes: "أشعة رقمية وحشو مؤقت" },
    p8: { category: "الترميم", item: "تاج زيركون كامل", description: "تاج خزفي عالي القوة والجمال مصمم رقمياً.", duration: "زيارتان", includes: "تاج مؤقت وضمان مختبر 5 سنوات" },
    p9: { category: "التجميل", item: "تبييض الأسنان بالليزر في العيادة", description: "تبييض آمن على المينا لتفتيح لون الأسنان عدة درجات في جلسة واحدة.", duration: "60 دقيقة", includes: "حماية اللثة وجل لتقليل الحساسية" },
    p10: { category: "التجميل", item: "عدسات الفينير الخزفية (للسن الواحد)", description: "عدسات خزفية رقيقة مصنوعة يدوياً لتناسق الابتسامة.", duration: "زيارتان", includes: "تصميم رقمي للابتسامة ومعاينة تجريبية" },
    p11: { category: "الطوارئ", item: "فحص طارئ وتخفيف الألم", description: "تقييم فوري وتسكين للألم الحاد أو الكسور أو التورم.", duration: "30 دقيقة", includes: "أشعة تشخيصية وضماد مهدئ" },
    p12: { category: "الطوارئ", item: "خلع سن بسيط", description: "خلع لطيف تحت تخدير موضعي كامل مع إرشادات التعافي.", duration: "30 دقيقة", includes: "متابعة بعد الإجراء" },
  };

  const localizedPriceItems = isAr
    ? priceItems.map((p) => (arPriceMap[p.id] ? { ...p, ...arPriceMap[p.id] } : p))
    : priceItems;

  const filteredItems = localizedPriceItems.filter((item) => {
    const matchesTab = activeTab === "all" || item.categoryId === activeTab;
    const matchesSearch =
      searchQuery.trim() === "" ||
      item.item.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const { wrapRef: priceTableWrapRef, scrollEdge } = useScrollEdge(filteredItems.length, "end");

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location">
            <span aria-hidden="true" /> {isAr ? "شفافية معلنة" : "Published Transparency"}
          </p>
          <h1 id="page-title">{isAr ? "أسعار شفافة، معلنة بوضوح." : "Transparent pricing, published clearly."}</h1>
          <p className="hero-description">
            {isAr
              ? "نؤمن بأنك تستحق وضوحاً كاملاً بشأن تكاليف رعاية فمك. يُقدَّم كل علاج بعرض سعر مكتوب قبل بدء الإجراءات السريرية."
              : "We believe you deserve total clarity regarding your oral health investments. Every treatment is quoted in writing before clinical procedures commence."}
          </p>
        </div>
        <PageHeroVisual src="/images/hero-pricelist.jpg" />
      </section>

      {/* Pricing Guarantees Banner */}
      <section className="pricing-guarantees-strip" aria-label={isAr ? "التزاماتنا بالأسعار" : "Our Pricing Commitments"}>
        <div className="guarantees-grid">
          <div className="guarantee-card">
            <div className="guarantee-icon-wrap" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" className="guarantee-icon">
                <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm3.2 6.3-4 4a.8.8 0 0 1-1.1 0l-2-2a.8.8 0 1 1 1.1-1.1l1.5 1.4 3.4-3.4a.8.8 0 0 1 1.1 1.1Z" fill="currentColor"/>
              </svg>
            </div>
            <div className="guarantee-copy">
              <strong>{isAr ? "عروض أسعار مكتوبة ومفصّلة" : "Itemized Written Quotes"}</strong>
              <span>{isAr ? "لا مفاجآت غير متوقعة في فاتورتك" : "No unexpected surprises on your invoice"}</span>
            </div>
          </div>

          <div className="guarantee-card">
            <div className="guarantee-icon-wrap" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" className="guarantee-icon">
                <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2h7A2.5 2.5 0 0 1 16 4.5v11a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 15.5v-11Zm3 3.5a1 1 0 0 0 0 2h6a1 1 0 1 0 0-2H7Zm0 4a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2H7Z" fill="currentColor"/>
              </svg>
            </div>
            <div className="guarantee-copy">
              <strong>{isAr ? "تفصيل الضريبة والرسوم" : "VAT & Fee Breakdown"}</strong>
              <span>{isAr ? "توضيح ضريبة القيمة المضافة 14% بشفافية" : "Standard 14% VAT detailed clearly"}</span>
            </div>
          </div>

          <div className="guarantee-card">
            <div className="guarantee-icon-wrap" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" className="guarantee-icon">
                <path d="M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM9.2 6a.8.8 0 0 1 1.6 0v4.2l2.6 1.5a.8.8 0 0 1-.8 1.4l-3-1.8A.8.8 0 0 1 9.2 12.6V6Z" fill="currentColor"/>
              </svg>
            </div>
            <div className="guarantee-copy">
              <strong>{isAr ? "مدد زمنية واضحة" : "Transparent Timelines"}</strong>
              <span>{isAr ? "الوقت التقديري لكل خطوة علاجية" : "Estimated chair time per clinical step"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Pricelist Section */}
      <section className="pricelist-section section-wrap" aria-labelledby="pricelist-title">
        <div className="section-intro">
          <div>
            <p className="section-label">{isAr ? "قائمة الأسعار" : "Price List"}</p>
            <h2 id="pricelist-title">{isAr ? "الرسوم السريرية المعلنة." : "Published clinical fees."}</h2>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="pricelist-toolbar">
          <div className="pricelist-search-box">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              aria-label={isAr ? "ابحث في العلاجات أو الفئات" : "Search treatments or categories"}
              placeholder={isAr ? "ابحث باسم الإجراء (مثل: زيركون، تنظيف، حشو)..." : "Search by procedure name (e.g. Zirconia, Scaling, Filling)..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pricelist-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="clear-search-btn"
                aria-label={isAr ? "مسح البحث" : "Clear search input"}
              >
                ✕
              </button>
            )}
          </div>

          <div className="pricelist-tab-pills" role="tablist" aria-label={isAr ? "تصفية الأسعار حسب القسم" : "Filter prices by treatment department"}>
            {localizedTabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`tab-pill ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
                type="button"
              >
                <span>{tab.label}</span>
                <span className="tab-pill-count">
                  {tab.id === "all"
                    ? priceItems.length
                    : priceItems.filter((i) => i.categoryId === tab.id).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Polished Price Cards & Table Wrap */}
        <div className="price-table-card">
          <div
            className="price-table-wrap"
            data-scroll-edge={scrollEdge}
            ref={priceTableWrapRef}
          >
            <table className="price-table" aria-labelledby="pricelist-title">
              <thead>
                <tr>
                  <th scope="col" className="col-procedure">{isAr ? "الإجراء والتفاصيل" : "Procedure & Details"}</th>
                  <th scope="col" className="col-duration numeric">{isAr ? "المدة" : "Duration"}</th>
                  <th scope="col" className="col-price numeric">{isAr ? "الرسوم القياسية" : "Standard Fee"}</th>
                  <th scope="col" className="col-action">{isAr ? "إجراء" : "Action"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty-price-state">
                      <p>{isAr ? `لا توجد إجراءات مطابقة لـ "${searchQuery}"` : `No procedures found matching “${searchQuery}”`}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setActiveTab("all");
                        }}
                        className="button button-outline"
                      >
                        {isAr ? "إعادة ضبط الفلاتر" : "Reset filters"}
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="price-row">
                      <td className="col-procedure">
                        <div className="procedure-meta">
                          <span className="price-category-badge">{item.category}</span>
                          {item.popular && (
                            <span className="popular-tag">{isAr ? "الأكثر طلباً" : "Commonly Requested"}</span>
                          )}
                        </div>
                        <strong className="price-item-title">{item.item}</strong>
                        <p className="price-item-desc">{item.description}</p>
                        <span className="price-item-includes">
                          <span className="check-dot" aria-hidden="true">✓</span> {isAr ? "يشمل:" : "Includes:"} {item.includes}
                        </span>
                      </td>

                      <td className="numeric col-duration">
                        <span className="duration-pill">{item.duration}</span>
                      </td>

                      <td className="numeric col-price">
                        <span className="price-amount">{item.price}</span>
                        <span className="price-vat-sub">{isAr ? "+14% ضريبة قيمة مضافة" : "+14% VAT applicable"}</span>
                      </td>

                      <td className="col-action">
                        <Link
                          href={`/contact?service=${encodeURIComponent(item.item)}`}
                          className="button button-outline table-book-btn"
                          aria-label={isAr ? `احجز موعداً لـ ${item.item}` : `Book appointment for ${item.item}`}
                        >
                          {isAr ? "احجز ←" : "Book →"}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="price-card-footer">
            <div className="price-note-group">
              <span className="note-star" aria-hidden="true">ℹ</span>
              <p className="price-note">
                <strong>{isAr ? "ملاحظة طبية:" : "Medical Notice:"}</strong>{" "}
                {isAr
                  ? "الأسعار المدرجة هي تقديرات سريرية قياسية. تعتمد التكلفة الدقيقة للعلاج على الحالة الفردية بعد الفحص السريري والأشعة."
                  : "The prices listed are standard clinical estimates. Exact treatment fees depend on individual anatomical complexity, which is determined following physical examination and digital radiograph review."}
              </p>
            </div>
            <Link href="/contact" className="button button-primary">
              {isAr ? "احجز استشارة مع عرض سعر مكتوب ←" : "Book consultation with written quote →"}
            </Link>
          </div>
        </div>

        {/* Insurance & Payment Options Strip */}
        <div className="payment-options-box">
          <div className="payment-options-header">
            <h3>{isAr ? "وسائل الدفع المقبولة والفوترة المباشرة" : "Accepted Payment & Direct Billing"}</h3>
            <p>{isAr ? "طرق مرنة للعناية بابتسامتك دون تأخير إداري." : "Flexible ways to take care of your smile without administrative delays."}</p>
          </div>
          <div className="payment-badges-row">
            <span className="payment-chip">
              <svg width="28" height="20" viewBox="0 0 24 16" fill="none" aria-hidden="true">
                <rect x="0.5" y="0.5" width="23" height="15" rx="2.5" fill="#0F766E" stroke="#0D9488" />
                <rect x="0.5" y="3.5" width="23" height="3" fill="#134E4A" />
                <rect x="3" y="9" width="5" height="3.5" rx="0.75" fill="#FBBF24" />
                <rect x="14" y="10" width="6" height="1.5" rx="0.75" fill="#CCFBF1" />
              </svg>
              {isAr ? "بطاقة خصم مباشر" : "Debit Card"}
            </span>
            <span className="payment-chip">
              <svg width="56" height="20" viewBox="0 0 56 18" fill="none" aria-hidden="true">
                <path
                  d="M20.6 13.5H17.9L19.6 4.5H22.3L20.6 13.5ZM15.5 4.5L13.0 10.7L12.7 9.2L11.8 5.3C11.6 4.7 11.1 4.5 10.5 4.5H6.1L6.0 4.8C7.0 5.0 8.0 5.4 8.7 5.8L11.1 13.5H13.9L18.3 4.5H15.5ZM36.2 13.5H38.7L36.5 4.5H34.3C33.7 4.5 33.3 4.8 33.1 5.3L29.5 13.5H32.3L32.9 11.9H36.3L36.2 13.5ZM33.6 9.8L35.0 6.1L35.8 9.8H33.6ZM29.4 6.7L29.8 4.7C29.0 4.4 28.0 4.3 27.1 4.3C24.4 4.3 22.6 5.6 22.6 7.4C22.6 8.8 23.9 9.5 24.9 10.0C25.9 10.5 26.3 10.8 26.3 11.2C26.3 11.9 25.4 12.2 24.6 12.2C23.4 12.2 22.7 12.0 21.8 11.6L21.4 13.7C22.2 14.0 23.4 14.2 24.5 14.2C27.4 14.2 29.2 12.9 29.2 11.0C29.2 9.9 28.5 9.1 27.0 8.4C26.1 7.9 25.5 7.6 25.5 7.2C25.5 6.7 26.0 6.3 27.1 6.3C28.0 6.3 28.8 6.5 29.4 6.7Z"
                  fill="#1434CB"
                />
                <circle cx="44.5" cy="9" r="5.5" fill="#EB001B" />
                <circle cx="50.5" cy="9" r="5.5" fill="#F79E1B" />
                <path
                  d="M47.5 4.65C48.7 5.65 49.5 7.23 49.5 9C49.5 10.77 48.7 12.35 47.5 13.35C46.3 12.35 45.5 10.77 45.5 9C45.5 7.23 46.3 5.65 47.5 4.65Z"
                  fill="#FF5F00"
                />
              </svg>
              Visa / MasterCard
            </span>
            <span className="payment-chip">
              <svg width="42" height="20" viewBox="0 0 38 16" fill="none" aria-hidden="true">
                <path
                  d="M7.6 3.7C8.1 3.1 8.4 2.3 8.3 1.5C7.6 1.5 6.7 2.0 6.2 2.6C5.7 3.1 5.4 3.9 5.5 4.7C6.3 4.8 7.1 4.3 7.6 3.7ZM8.3 4.9C7.1 4.8 6.1 5.6 5.5 5.6C4.9 5.6 4.1 4.9 3.1 4.9C1.9 4.9 0.7 5.6 0.1 6.7C-1.2 8.9 -0.2 12.2 1.0 14.0C1.6 14.9 2.3 15.9 3.3 15.8C4.2 15.8 4.6 15.2 5.6 15.2C6.7 15.2 7.0 15.8 8.0 15.8C9.0 15.8 9.6 14.9 10.2 14.0C10.9 13.0 11.2 12.0 11.2 11.9C11.2 11.9 9.3 11.2 9.3 9.0C9.3 7.1 10.8 6.2 10.9 6.2C10.0 4.9 8.7 4.9 8.3 4.9Z"
                  fill="#111827"
                />
                <path
                  d="M15.8 2.8C17.8 2.8 19.2 4.1 19.2 6.0C19.2 7.9 17.8 9.2 15.8 9.2H13.7V13.0H12.0V2.8H15.8ZM13.7 7.8H15.4C16.8 7.8 17.5 7.1 17.5 6.0C17.5 4.9 16.8 4.2 15.4 4.2H13.7V7.8ZM22.3 13.1C20.8 13.1 19.8 12.2 19.8 10.9C19.8 9.5 20.9 8.8 22.8 8.7L24.8 8.6V8.0C24.8 7.1 24.2 6.6 23.2 6.6C22.3 6.6 21.7 7.0 21.5 7.7H20.0C20.1 6.3 21.4 5.3 23.3 5.3C25.2 5.3 26.4 6.3 26.4 7.9V13.0H24.9V11.8H24.8C24.3 12.6 23.4 13.1 22.3 13.1ZM22.7 11.8C23.9 11.8 24.8 11.0 24.8 10.0V9.7L23.0 9.8C21.9 9.9 21.4 10.3 21.4 10.9C21.4 11.4 21.9 11.8 22.7 11.8ZM28.7 15.6C28.3 15.6 27.9 15.6 27.7 15.5V14.2C27.9 14.3 28.2 14.3 28.4 14.3C29.1 14.3 29.5 14.0 29.7 13.2L29.9 12.8L27.1 5.4H28.9L30.8 11.2H30.9L32.8 5.4H34.5L31.4 13.5C30.8 15.0 30.1 15.6 28.7 15.6Z"
                  fill="#111827"
                />
              </svg>
              Apple Pay
            </span>
            <span className="payment-chip">
              <svg width="42" height="20" viewBox="0 0 38 16" fill="none" aria-hidden="true">
                <path
                  d="M11.6 8.2C11.6 7.8 11.6 7.4 11.5 7.0H6.0V9.3H9.2C9.0 10.0 8.6 10.7 8.0 11.1V12.6H9.9C11.0 11.5 11.6 10.0 11.6 8.2Z"
                  fill="#4285F4"
                />
                <path
                  d="M6.0 14.0C7.6 14.0 8.9 13.5 9.9 12.6L8.0 11.1C7.5 11.5 6.8 11.7 6.0 11.7C4.5 11.7 3.2 10.7 2.7 9.3H0.8V10.8C1.8 12.8 3.7 14.0 6.0 14.0Z"
                  fill="#34A853"
                />
                <path
                  d="M2.7 9.3C2.6 8.9 2.5 8.5 2.5 8.0C2.5 7.5 2.6 7.1 2.7 6.7V5.2H0.8C0.3 6.1 0.0 7.0 0.0 8.0C0.0 9.0 0.3 9.9 0.8 10.8L2.7 9.3Z"
                  fill="#FBBC05"
                />
                <path
                  d="M6.0 4.3C6.9 4.3 7.7 4.6 8.3 5.2L10.0 3.5C8.9 2.5 7.6 2.0 6.0 2.0C3.7 2.0 1.8 3.2 0.8 5.2L2.7 6.7C3.2 5.3 4.5 4.3 6.0 4.3Z"
                  fill="#EA4335"
                />
                <path
                  d="M17.2 3.2C19.0 3.2 20.3 4.4 20.3 6.1C20.3 7.8 19.0 9.0 17.2 9.0H15.2V12.6H13.8V3.2H17.2ZM15.2 7.8H17.0C18.2 7.8 18.9 7.1 18.9 6.1C18.9 5.1 18.2 4.4 17.0 4.4H15.2V7.8ZM23.4 12.7C22.0 12.7 21.1 11.9 21.1 10.7C21.1 9.4 22.1 8.8 23.9 8.7L25.7 8.6V8.0C25.7 7.2 25.1 6.7 24.2 6.7C23.4 6.7 22.8 7.1 22.7 7.7H21.3C21.4 6.5 22.5 5.6 24.3 5.6C26.0 5.6 27.1 6.5 27.1 7.9V12.6H25.7V11.5H25.6C25.1 12.2 24.3 12.7 23.4 12.7ZM23.7 11.5C24.8 11.5 25.7 10.8 25.7 9.9V9.6L24.0 9.7C23.0 9.8 22.5 10.2 22.5 10.7C22.5 11.2 23.0 11.5 23.7 11.5ZM29.4 15.0C29.0 15.0 28.7 15.0 28.5 14.9V13.7C28.7 13.8 28.9 13.8 29.1 13.8C29.7 13.8 30.1 13.5 30.3 12.8L30.5 12.4L27.9 5.7H29.5L31.2 10.9H31.3L33.0 5.7H34.5L31.7 13.1C31.2 14.4 30.5 15.0 29.4 15.0Z"
                  fill="#5F6368"
                />
              </svg>
              Google Pay
            </span>
            <span className="payment-chip">
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M10 1.5L3 4.5V9.5C3 14.0 6.0 17.8 10 18.8C14.0 17.8 17 14.0 17 9.5V4.5L10 1.5Z"
                  fill="#0D9488"
                />
                <path
                  d="M9 6.5H11V9H13.5V11H11V13.5H9V11H6.5V9H9V6.5Z"
                  fill="#FFFFFF"
                />
              </svg>
              {isAr ? "فوترة مباشرة لاسترداد التأمين" : "Direct Insurance Reimbursement Invoicing"}
            </span>
            <span className="payment-chip">
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect x="2" y="3.5" width="16" height="14" rx="2.5" fill="#0284C7" />
                <path d="M2 7.5H18" stroke="#E0F2FE" strokeWidth="1.5" />
                <circle cx="6.5" cy="11.5" r="1.2" fill="#FFFFFF" />
                <circle cx="10" cy="11.5" r="1.2" fill="#FFFFFF" />
                <circle cx="13.5" cy="11.5" r="1.2" fill="#FFFFFF" />
                <circle cx="6.5" cy="14.5" r="1.2" fill="#BAE6FD" />
                <circle cx="10" cy="14.5" r="1.2" fill="#BAE6FD" />
              </svg>
              {isAr ? "خيارات تقسيط 4 أشهر بدون فوائد (0%)" : "0% 4-Month Installment Options"}
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
