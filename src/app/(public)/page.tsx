import "@/app/home.css";
import { CareCarousel } from "@/components/public/care-carousel";
import { AppointmentRequestDemo } from "@/components/public/appointment-request-demo";
import { getPublicClinicSettings } from "@/lib/public-clinic-settings";
import { HomeHeroVideo } from "@/components/public/home-hero-video";
import ToothScroll from "@/components/public/toothScroll";
import { ArrowUpRight } from "@/components/icons";
import { getPublicLocale } from "@/lib/public-locale";

const services = [
  {
    title: "Preventive care",
    description: "Routine visits and guidance that help keep everyday oral health on track.",
  },
  {
    title: "Restorative dentistry",
    description: "Treatment options discussed clearly, with a plan shaped around each patient.",
  },
  {
    title: "Smile care",
    description: "A considered approach to the appearance and function of your smile.",
  },
];

const careSteps = ["Listen", "Examine", "Plan", "Follow up"];

function ArrowDown() {
  return (
    <svg className="inline-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 13v-10M4 9l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="check-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 8.2 3 3 6-6.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className="plus-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default async function Home() {
  const [clinicSettings, locale] = await Promise.all([
    getPublicClinicSettings(),
    getPublicLocale(),
  ]);
  const isAr = locale === "ar";
  const localizedServices = isAr
    ? [
        {
          title: "الرعاية الوقائية",
          description: "زيارات دورية وإرشادات تساعد في الحفاظ على صحة فمك اليومية.",
        },
        {
          title: "طب الأسنان الترميمي",
          description: "مناقشة خيارات العلاج بوضوح، مع خطة مصممة لكل مريض.",
        },
        {
          title: "العناية بالابتسامة",
          description: "نهج مدروس لمظهر ابتسامتك ووظيفتها.",
        },
      ]
    : services;
  const localizedCareSteps = isAr
    ? ["نستمع", "نفحص", "نخطط", "نتابع"]
    : careSteps;

  return (
    <div className="home-page">


      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">
            {isAr ? (
              <>رعاية الأسنان، أصبحت <em>واضحة.</em></>
            ) : (
              <>Dental care, made <em>clear.</em></>
            )}
          </h1>
          <p className="hero-description">
            {isAr
              ? "تبدأ رعايتك بحوار. نستمع إلى مخاوفك، ونشرح لك خياراتك بوضوح، ونرشدك في كل خطوة قادمة."
              : "Your care starts with a conversation. We listen to your concerns, explain your options clearly, and guide you through every next step."}
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="/contact">
              {isAr ? "خيارات التواصل" : "Contact options"} <ArrowUpRight />
            </a>
            <a className="text-link" href="#care">{isAr ? "استكشف الرعاية" : "Explore care"} <ArrowDown /></a>
          </div>
          <div className="hero-note">
            <span className="note-check"><CheckIcon /></span>
            <span>{isAr ? "محادثات واضحة. رعاية مصممة من أجلك." : "Clear conversations. Care shaped around you."}</span>
          </div>
        </div>

        <HomeHeroVideo />

      </section>

      <section className="visit-strip" aria-label={isAr ? "تفاصيل الزيارة الأولى" : "Appointment card example details"}>
        <div className="visit-mark"><span><PlusIcon /></span> {isAr ? "في الزيارة الأولى" : "AT FIRST VISIT"}</div>
        <div className="visit-item"><span>{isAr ? "البداية" : "THE START"}</span><strong>{isAr ? "حوار مثمر" : "A fruitful conversation"}</strong></div>
        <div className="visit-item"><span>{isAr ? "التركيز" : "THE FOCUS"}</span><strong>{isAr ? "أسئلتك أولاً" : "Your questions first"}</strong></div>
        <div className="visit-item"><span>{isAr ? "الخطوة التالية" : "THE NEXT STEP"}</span><strong>{isAr ? "خيارات واضحة معاً" : "Clear options, together"}</strong></div>
        <a href="/contact" className="button button-primary visit-action">
          {isAr ? "خيارات التواصل" : "Contact options"} <ArrowUpRight />
        </a>
      </section>

      <CareCarousel services={localizedServices} />

      <ToothScroll />

      <section className="approach-section" id="approach" aria-labelledby="approach-title">
        <div className="approach-inner">
          <div className="approach-heading">
            <h2 id="approach-title">{isAr ? "أنت شريك في كل قرار." : "You stay part of every decision."}</h2>
            <p>{isAr ? "الرعاية حوار وليست مجرد قائمة مهام. إليك طريقة واضحة للتفكير في زيارتك." : "Care is a conversation, not a checklist. Here is a clear way to think about a visit."}</p>
          </div>
          <ol className="care-steps">
            {localizedCareSteps.map((step, index) => (
              <li key={step}>
                <span className="step-index">0{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="section-wrap request-wrap">
        <AppointmentRequestDemo clinicPhone={clinicSettings.phone} />
      </div>
    </div>
  );
}

