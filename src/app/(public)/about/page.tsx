import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import { ArrowUpRight } from "@/components/icons";
import { getPublicLocale } from "@/lib/public-locale";

const values = [
  {
    title: "Listen first",
    description: "Every visit begins with your concerns, not our assumptions. We take time to understand your history, goals, and questions before discussing options.",
  },
  {
    title: "Explain clearly",
    description: "Dental terminology can be opaque. We translate findings into plain language so you can make informed decisions without pressure.",
  },
  {
    title: "Plan together",
    description: "Treatment plans are collaborations. We present options with trade-offs, costs, and timelines — you choose what fits your life.",
  },
  {
    title: "Follow through",
    description: "Your dentist can discuss recommended follow-up and answer questions about caring for your teeth between visits.",
  },
];

const clinicHistory = [
  {
    chapter: "The beginning",
    title: "A first visit that makes room",
    description: "The clinic starts by hearing each patient’s goals and concerns before discussing treatment.",
  },
  {
    chapter: "The practice grows",
    title: "Care connects around people",
    description: "Preventive, restorative, and family dentistry become parts of one considered care journey.",
  },
  {
    chapter: "A point of difference",
    title: "Choices come with context",
    description: "Doctors explain options, trade-offs, and costs in plain language before patients decide what feels right.",
  },
  {
    chapter: "Looking ahead",
    title: "The next step stays clear",
    description: "Follow-up and practical guidance continue the conversation beyond the appointment.",
  },
];

export default async function About() {
  const locale = await getPublicLocale();
  const isAr = locale === "ar";
  const localizedValues = isAr
    ? [
        {
          title: "نستمع أولاً",
          description: "تبدأ كل زيارة بمخاوفك، لا بافتراضاتنا. نخصص وقتاً لفهم تاريخك وأهدافك وأسئلتك قبل مناقشة الخيارات.",
        },
        {
          title: "نشرح بوضوح",
          description: "قد تكون المصطلحات الطبية معقدة. نترجم النتائج إلى لغة واضحة حتى تتخذ قراراتك بثقة ودون ضغط.",
        },
        {
          title: "نخطط معاً",
          description: "خطط العلاج شراكة بيننا. نعرض الخيارات مع المزايا والتكاليف والمدة الزمنية — وأنت تختار ما يناسبك.",
        },
        {
          title: "نتابع باستمرار",
          description: "يناقش طبيبك معك خطوات المتابعة الموصى بها ويجيب عن أسئلتك حول العناية بأسنانك بين الزيارات.",
        },
      ]
    : values;
  const localizedHistory = isAr
    ? [
        {
          chapter: "البداية",
          title: "زيارة أولى تمنحك المساحة",
          description: "تبدأ العيادة بالاستماع إلى أهداف كل مريض ومخاوفه قبل مناقشة العلاج.",
        },
        {
          chapter: "نمو العيادة",
          title: "رعاية مترابطة حول الإنسان",
          description: "تتكامل الرعاية الوقائية والترميمية وطب أسنان العائلة في رحلة رعاية واحدة مدروسة.",
        },
        {
          chapter: "نقطة تميز",
          title: "خيارات واضحة بالسياق الكامل",
          description: "يشرح الأطباء الخيارات والتكاليف بلغة بسيطة قبل أن يقرر المريض ما يناسبه.",
        },
        {
          chapter: "نظرة للمستقبل",
          title: "الخطوة التالية واضحة دائماً",
          description: "تستمر المتابعة والإرشادات العملية لما بعد الموعد.",
        },
      ]
    : clinicHistory;

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location"><span aria-hidden="true" /> {isAr ? "عن عيادة نورث لاين للأسنان" : "About Northline Dental Clinic"}</p>
          <h1 id="page-title">
            {isAr ? (
              <>عيادة بُنيت حول <em>الحوار.</em></>
            ) : (
              <>A clinic built around <em>conversation.</em></>
            )}
          </h1>
          <p className="hero-description">
            {isAr
              ? "استكشف نهجنا، قصتنا، ورحلة المريض لدينا."
              : "Explore our approach, illustrative history, and patient journey."}
          </p>
        </div>
        <PageHeroVisual src="/images/hero-about.jpg" />
      </section>

      <section className="values-section section-wrap animate-fade-in-up delay-300" aria-labelledby="values-title">
        <div className="section-intro">
          <div>
            <p className="section-label">{isAr ? "مبادئنا" : "Our principles"}</p>
            <h2 id="values-title">{isAr ? "أربعة التزامات توجه كل زيارة." : "Four commitments that guide every visit."}</h2>
          </div>
        </div>
        <div className="values-grid">
          {localizedValues.map((value, index) => (
            <article className="value-card" key={value.title}>
              <span className="value-index">0{index + 1}</span>
              <h3>{value.title}</h3>
              <p>{value.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="clinic-history-section" aria-labelledby="clinic-history-title">
        <div className="clinic-history-inner">
          <div className="section-intro">
            <div>
              <p className="section-label">{isAr ? "قصتنا" : "Our story"}</p>
              <h2 id="clinic-history-title">{isAr ? "أكثر من مجرد قائمة خدمات. إنه أسلوب رعاية." : "More than a list of services. A way of caring."}</h2>
            </div>

          </div>
          <div className="clinic-story-prologue">
            <p className="clinic-story-kicker">{isAr ? "قصة نورث لاين" : "The Northline story"}</p>
            <p className="clinic-story-prologue-copy">
              {isAr
                ? "بدأت نورث لاين بسؤال واحد: «ما الأكثر أهمية بالنسبة لك؟» هذا السؤال يشكّل كل فصل — من الحوار الأول إلى خطة واضحة ومتابعة مدروسة."
                : "Northline began with one question: “What matters most to you?” In this imagined clinic, that question shapes every chapter—from the first conversation to a clear plan and thoughtful follow-up."}
            </p>
          </div>
          <ol className="clinic-history">
            {localizedHistory.map((milestone, index) => (
              <li className="clinic-history-entry" key={milestone.chapter}>
                <span className="clinic-history-marker" aria-hidden="true">0{index + 1}</span>
                <article className="clinic-history-card">
                  <p className="clinic-history-chapter">{milestone.chapter}</p>
                  <h3>{milestone.title}</h3>
                  <p>{milestone.description}</p>
                </article>
              </li>
            ))}
          </ol>
          <aside className="clinic-story-distinction" aria-labelledby="clinic-story-distinction-title">
            <div>
              <p className="clinic-story-kicker">{isAr ? "ما يميزنا" : "What makes it distinct"}</p>
              <h3 id="clinic-story-distinction-title">{isAr ? "رحلة رعاية متصلة، مصممة معك." : "One connected care journey, shaped with you."}</h3>
            </div>
            <p>
              {isAr
                ? "خيارات واضحة، رعاية منسّقة، وخطوة تالية مفهومة — وليس مجرد قائمة علاجات."
                : "Clear options, coordinated care, and an understood next step—not just a list of treatments."}
            </p>
          </aside>
        </div>
      </section>

      <section className="cta-section section-wrap animate-fade-in-up delay-400" aria-labelledby="cta-title">
        <div className="cta-card">
          <h2 id="cta-title">{isAr ? "هل أنت مستعد لبدء الحوار؟" : "Ready to start a conversation?"}</h2>
          <p>{isAr ? "اطلع على تفاصيل التواصل ونموذج الحجز." : "See the example contact details and preview form."}</p>
          <a href="/contact" className="button button-primary">
            {isAr ? "خيارات التواصل" : "Contact options"} <ArrowUpRight />
          </a>
        </div>
      </section>
    </>
  );
}
