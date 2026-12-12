"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePublicLocale } from "@/components/public/public-locale-provider";
import "./care-carousel.css";

type CareService = { title: string; description: string };

const serviceImages = [
  { src: "/images/hero-services.jpg", alt: "Illustrative dental care setting" },
  { src: "/images/case-2-after.jpg", alt: "restorative dentistry" },
  { src: "/images/case-5-after.jpg", alt: "smile care" },
];

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionPreference() {
  return window.matchMedia(reducedMotionQuery).matches;
}

export function CareCarousel({ services }: { services: CareService[] }) {
  const { isAr } = usePublicLocale();
  const sectionRef = useRef<HTMLElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const reducedMotion = useSyncExternalStore(subscribeToReducedMotion, getReducedMotionPreference, () => false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reducedMotion || services.length === 0) return;

    let frame = 0;
    const update = () => {
      const stage = section.querySelector<HTMLElement>(".care-carousel-stage");
      if (!stage) return;
      const bounds = section.getBoundingClientRect();
      const travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
      const stickyTop = Number.parseFloat(getComputedStyle(section).getPropertyValue("--care-sticky-top")) || 0;
      const progress = Math.min(1, Math.max(0, (stickyTop - bounds.top) / travel));
      section.style.setProperty("--care-progress", String(progress));
      const nextSlide = Math.round(progress * (services.length - 1));
      setActiveSlide((current) => current === nextSlide ? current : nextSlide);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reducedMotion, services.length]);

  if (services.length === 0) return null;

  return (
    <section ref={sectionRef} className="care-carousel" id="care" aria-labelledby="care-title">
      <div className="care-carousel-stage">
        <div className="care-carousel-inner">
          <header className="care-carousel-intro">
            <h2 id="care-title">{isAr ? "طب الأسنان الجيد يبدأ بالفهم." : "Good dentistry begins with understanding."}</h2>
            <p>{isAr ? "نشرح الخدمات والعلاجات بوضوح، مع خطة مصممة لكل مريض." : "Services and treatments are explained clearly, with a plan shaped around each patient."}</p>
          </header>
          <div className="care-carousel-window" role="region" aria-roledescription="carousel" aria-label={isAr ? "خدمات رعاية الأسنان" : "Dental care services"}>
            <div className="care-carousel-track">
              {services.map((service, index) => {
                const image = serviceImages[index % serviceImages.length];
                return (
                  <article
                    className="care-carousel-slide"
                    key={service.title}
                    aria-hidden={!reducedMotion && activeSlide !== index}
                    aria-label={`${index + 1} of ${services.length}`}
                  >
                    <div className="care-carousel-image">
                      <Image src={image.src} alt={image.alt} fill sizes="(max-width: 767px) 100vw, 52vw" priority={index === 0} />
                    </div>
                    <div className="care-carousel-copy">
                      <span className="care-carousel-index">0{index + 1} / 0{services.length}</span>
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                      <Link className="care-carousel-link" href="/services">
                        {isAr ? "استكشف العلاجات" : "Explore treatments"}
                        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path d="M4 12 12 4M5 4h7v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
          <div className="care-carousel-progress" role="progressbar" aria-label={isAr ? "تقدم عرض الخدمات" : "Service carousel progress"} aria-valuemin={1} aria-valuemax={services.length} aria-valuenow={activeSlide + 1}>
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}
