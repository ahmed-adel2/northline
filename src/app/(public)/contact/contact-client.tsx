"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import {
  ArrowUpRight as BaseArrowUpRight,
  WhatsAppIcon as BaseWhatsAppIcon,
} from "@/components/icons";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { waLink } from "@/lib/format";
import { cancelVisit, createAppointmentReservation } from "./actions";
import type { CancelVisitState } from "./actions";
import { usePublicLocale } from "@/components/public/public-locale-provider";

export type ContactAvailabilityDay = {
  date: string;
  weekday: string;
  closed: boolean;
  slots: { time: string; booked: boolean }[];
};

type SelectedTime = { date: string; time: string };
type ContactDoctor = { id: string; fullName: string };

function ArrowUpRight() {
  return <BaseArrowUpRight className="contact-arrow-icon inline-icon" strokeWidth={1.75} />;
}

function PhoneIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function WhatsAppIcon() {
  return <BaseWhatsAppIcon size={20} />;
}

function MapPinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function formatDate(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : date;
}

function formatWeekdayDate(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return formatDate(date);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    return formatDate(date);
  }

  const weekday = new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    weekday: "long",
  }).format(parsedDate);
  return `${weekday}, ${formatDate(date)}`;
}

function getCalendarDateParts(date: string) {
  const parsedDate = new Date(`${date}T12:00:00Z`);
  return {
    month: parsedDate.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
    day: parsedDate.getUTCDate(),
  };
}

function formatTime(time: string) {
  const match = /^(\d{2}):(\d{2})/.exec(time);
  if (!match) return time;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatTimeRange(time: string) {
  const [hourStr, minuteStr] = time.split(":");
  const startMinutes = Number(hourStr) * 60 + Number(minuteStr);
  const endMinutes = startMinutes + 30;
  const endHour = Math.floor(endMinutes / 60) % 24;
  const endMinute = endMinutes % 60;
  const endTime = `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;

  const startFormatted = formatTime(time);
  const endFormatted = formatTime(endTime);
  const [startClock, startPeriod] = startFormatted.split(" ");
  const [, endPeriod] = endFormatted.split(" ");
  const compactStart = startClock.endsWith(":00") ? startClock.slice(0, -3) : startClock;

  if (startPeriod === endPeriod) {
    return `${compactStart} to ${endFormatted}`;
  }
  return `${compactStart} ${startPeriod} to ${endFormatted}`;
}

function openWhatsAppTab() {
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  return tab;
}

function navigateWhatsAppTab(tab: Window | null, url: string) {
  if (!tab || tab.closed) return false;
  tab.location.href = url;
  return true;
}

export function ContactClient({
  phone,
  email,
  address,
  availability,
  doctors = [],
  initialVisitReason = "Consultation",
  initialDoctorId = "",
  signedIn,
  accountLinked,
  nextVisit,
}: {
  phone: string;
  email: string;
  address: string;
  availability: ContactAvailabilityDay[];
  doctors?: ContactDoctor[];
  initialVisitReason?: string;
  initialDoctorId?: string;
  signedIn: boolean;
  accountLinked: boolean;
  nextVisit: {
    id: string;
    date: string;
    time: string;
    doctorName: string | null;
    cancellationPending: boolean;
  } | null;
}) {
  const { isAr } = usePublicLocale();
  const [step, setStep] = useState(0);
  const [selectedTime, setSelectedTime] = useState<SelectedTime | null>(null);
  const [selectionError, setSelectionError] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [cancelState, cancelAction, isCancelling] = useActionState<CancelVisitState, FormData>(
    cancelVisit,
    { ok: false },
  );
  const cancelWhatsAppTabRef = useRef<Window | null>(null);
  const [cancelWhatsAppFallback, setCancelWhatsAppFallback] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const [reservationPending, startReservation] = useTransition();
  const [reservationSubmitted, setReservationSubmitted] = useState(false);
  const [preferredDoctorName, setPreferredDoctorName] = useState<string | null>(null);
  const [reservationWhatsAppFallback, setReservationWhatsAppFallback] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const nextVisitDateParts = nextVisit ? getCalendarDateParts(nextVisit.date) : null;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (cancelWhatsAppTabRef.current && !cancelWhatsAppTabRef.current.closed) {
        cancelWhatsAppTabRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    if (cancelState.cancellationRequested) {
      const { date, time } = cancelState.cancellationRequested;
      const message = `Hello Northline Dental Clinic, I submitted a cancellation request for my visit on ${formatDate(date)} at ${formatTime(time)} through the clinic website. Please review it. Thank you.`;
      const url = waLink(phone, message);
      if (!navigateWhatsAppTab(cancelWhatsAppTabRef.current, url)) {
        setCancelWhatsAppFallback(url);
      }
      cancelWhatsAppTabRef.current = null;
      return;
    }

    if (cancelState.error) {
      if (cancelWhatsAppTabRef.current && !cancelWhatsAppTabRef.current.closed) {
        cancelWhatsAppTabRef.current.close();
      }
      cancelWhatsAppTabRef.current = null;
    }
  }, [cancelState, phone]);

  function handleCancelSubmit() {
    setCancelWhatsAppFallback(null);
    cancelWhatsAppTabRef.current = openWhatsAppTab();
  }

  function handleCopy(text: string, key: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000);
    }).catch(() => {});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0) {
      if (!selectedTime) {
        setSelectionError("Choose one of the available times to continue.");
        return;
      }
      setSelectionError("");
      setStep(1);
      return;
    }
    if (step !== 1 || !event.currentTarget.reportValidity()) return;
    if (!selectedTime) {
      setSelectionError("Choose one of the available times to continue.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const patientName = String(formData.get("name") ?? "").trim();
    const patientPhone = String(formData.get("phone") ?? "").trim();
    const preferredDoctorId = String(formData.get("preferredDoctorId") ?? "");
    const preferredDoctor = doctors.find((doctor) => doctor.id === preferredDoctorId);
    setPreferredDoctorName(preferredDoctor?.fullName ?? null);
    formData.set("requestedDate", selectedTime.date);
    formData.set("requestedTime", selectedTime.time);
    formData.set("visitReason", initialVisitReason || "Consultation");
    setReservationError("");
    setReservationWhatsAppFallback(null);
    const whatsAppTab = openWhatsAppTab();
    startReservation(async () => {
      try {
        const result = await createAppointmentReservation(formData);
        if (!result.ok) {
          if (whatsAppTab && !whatsAppTab.closed) whatsAppTab.close();
          setReservationError(result.error || "Your request could not be saved. Please try again.");
          return;
        }

        setReservationSubmitted(true);
        setStep(2);
        const requestedDoctor = preferredDoctor ? ` Preferred dentist: ${preferredDoctor.fullName}.` : "";
        const message = `Hello Northline Dental Clinic, I submitted an appointment request for ${formatDate(selectedTime.date)} at ${formatTime(selectedTime.time)}. Name: ${patientName}. Contact number: ${patientPhone}.${requestedDoctor} Please review it. Thank you.`;
        const url = waLink(phone, message);
        if (!navigateWhatsAppTab(whatsAppTab, url)) {
          setReservationWhatsAppFallback(url);
        }
      } catch (error) {
        if (whatsAppTab && !whatsAppTab.closed) whatsAppTab.close();
        throw error;
      }
    });
  }

  const totalAvailable = availability.reduce(
    (count, day) => count + day.slots.filter((slot) => !slot.booked).length,
    0,
  );

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location"><span aria-hidden="true" /> {isAr ? "مكتب العيادة المباشر" : "Direct clinic desk"}</p>
          <h1 id="page-title">{isAr ? "ابدأ حواراً." : "Start a conversation."}</h1>
          <p className="hero-description">
            {isAr
              ? "سواء كنت تحجز فحصاً دورياً، أو تستشير حول خطة علاج، أو لديك أسئلة عن الرعاية — نحن هنا لمساعدتك."
              : "Whether you are booking a routine hygiene check, consulting on treatment plans, or have questions about care — we are here to help."}
          </p>
        </div>
        <PageHeroVisual src="/images/hero-contact.jpg" />
      </section>

      <section className="contact-section section-wrap animate-fade-in-up delay-300" aria-labelledby="contact-title">
        <div className="contact-grid">
          <div className="contact-info">
            <div className="contact-info-header">
              <h2 id="contact-title">{isAr ? "تواصل مباشرة مع فريق الرعاية" : "Connect directly with our care team"}</h2>
              <p className="contact-lead">
                {isAr
                  ? "تواصل معنا عبر قناتك المفضلة. نرد بسرعة خلال ساعات العمل بإرشادات واضحة وإجابات وافية."
                  : "Reach us via your preferred channel. We respond promptly during clinical hours with clear guidance and unhurried answers."}
              </p>
            </div>

            <ul className="contact-details-list" role="list">
              <li>
                <a href={`tel:${phone}`} className="contact-card-item" aria-label={`Call clinic at ${phone}`}>
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><PhoneIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">{isAr ? "خط الهاتف المباشر" : "Direct phone line"}</span>
                      <span className="contact-card-value" dir="ltr">{phone}</span>
                    </div>
                  </div>
                  <div className="contact-card-action">
                    <button type="button" className={`contact-action-btn ${copiedKey === "phone" ? "copied" : ""}`} onClick={(e) => handleCopy(phone, "phone", e)} title={isAr ? "نسخ رقم الهاتف" : "Copy phone number"}>
                      {copiedKey === "phone" ? <><CheckIcon /> {isAr ? "تم النسخ" : "Copied"}</> : <><CopyIcon /> {isAr ? "نسخ" : "Copy"}</>}
                    </button>
                    <ArrowUpRight />
                  </div>
                </a>
              </li>
              <li>
                <a href={`mailto:${email}`} className="contact-card-item" aria-label={`Email clinic at ${email}`}>
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><MailIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">{isAr ? "استفسارات البريد الإلكتروني" : "Email inquiries"}</span>
                      <span className="contact-card-value">{email}</span>
                    </div>
                  </div>
                  <div className="contact-card-action">
                    <button type="button" className={`contact-action-btn ${copiedKey === "email" ? "copied" : ""}`} onClick={(e) => handleCopy(email, "email", e)} title={isAr ? "نسخ البريد الإلكتروني" : "Copy email address"}>
                      {copiedKey === "email" ? <><CheckIcon /> {isAr ? "تم النسخ" : "Copied"}</> : <><CopyIcon /> {isAr ? "نسخ" : "Copy"}</>}
                    </button>
                    <ArrowUpRight />
                  </div>
                </a>
              </li>
              <li>
                <a href={waLink(phone)} target="_blank" rel="noopener noreferrer" className="contact-card-item" aria-label={isAr ? "تواصل عبر واتساب مع استقبال العيادة" : "Chat on WhatsApp with clinic reception"}>
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><WhatsAppIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">{isAr ? "واتساب فوري" : "WhatsApp Instant"} <span className="live-badge">{isAr ? "رد سريع" : "Fast reply"}</span></span>
                      <span className="contact-card-value">{isAr ? "فتح محادثة واتساب" : "Open WhatsApp Chat"}</span>
                    </div>
                  </div>
                  <div className="contact-card-action"><ArrowUpRight /></div>
                </a>
              </li>
              <li>
                <a href={googleMapsSearchUrl(address)} target="_blank" rel="noopener noreferrer" className="contact-card-item" aria-label={isAr ? "عرض موقع العيادة على خرائط جوجل" : "View clinic location on Google Maps"}>
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><MapPinIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">{isAr ? "موقع العيادة" : "Clinic Location"}</span>
                      <span className="contact-card-value">{address}</span>
                    </div>
                  </div>
                  <div className="contact-card-action"><ArrowUpRight /></div>
                </a>
              </li>
            </ul>

            <section className="next-visit-section" aria-labelledby="next-visit-title">
              <h3 id="next-visit-title">{signedIn ? (isAr ? "زيارتك القادمة" : "Your next visit") : (isAr ? "سجّل الدخول لمراجعة زيارتك القادمة" : "Sign in to review your next visit")}</h3>
              {!signedIn ? (
                <>
                  <p>{isAr ? "ستظهر زيارتك القادمة المؤكدة هنا بعد تسجيل الدخول." : "Your next confirmed clinic visit will appear here after you sign in."}</p>
                  <Link className="button button-primary next-visit-sign-in" href="/sign-in?redirect_url=%2Fcontact">
                    {isAr ? "تسجيل الدخول" : "Sign in"}
                  </Link>
                </>
              ) : (
                <>
                  {cancelState.cancellationRequested && (
                    <div className="next-visit-feedback" role="status">
                      <p>Your cancellation request for <strong>{formatDate(cancelState.cancellationRequested.date)} at {formatTime(cancelState.cancellationRequested.time)}</strong> has been sent to reception for review.</p>
                      <p>If WhatsApp opens, review the draft and tap Send. If a new tab was blocked, use the button below.</p>
                      {cancelWhatsAppFallback && (
                        <a
                          className="button button-secondary whatsapp-reception-fallback"
                          href={cancelWhatsAppFallback}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open WhatsApp to notify reception <ArrowUpRight />
                        </a>
                      )}
                    </div>
                  )}
                  {nextVisit ? (
                    <>
                      <p className="next-visit-status">
                        {nextVisit.cancellationPending
                          ? isAr ? "طلب الإلغاء بانتظار مراجعة العيادة" : "Cancellation request awaiting clinic review"
                          : isAr ? "مؤكد من استقبال العيادة" : "Confirmed by clinic reception"}
                      </p>
                      <div className="next-visit-appointment">
                        <div className="next-visit-date-tile" aria-hidden="true">
                          {nextVisitDateParts && (
                            <>
                              <span>{nextVisitDateParts.month}</span>
                              <strong>{nextVisitDateParts.day}</strong>
                            </>
                          )}
                        </div>
                        <div className="next-visit-date-copy">
                          <time className="next-visit-date" dateTime={nextVisit.date}>{formatWeekdayDate(nextVisit.date)}</time>
                          <time className="next-visit-time" dateTime={`${nextVisit.date}T${nextVisit.time}`}>{formatTime(nextVisit.time)}</time>
                          <p className="next-visit-doctor">
                            <span>{isAr ? "الطبيب المعالج:" : "Assigned doctor:"}</span> {nextVisit.doctorName ?? (isAr ? "غير محدد" : "Not assigned")}
                          </p>
                        </div>
                      </div>
                      {nextVisit.cancellationPending ? null : confirmCancel ? (
                        <div className="next-visit-confirm" role="group" aria-label={isAr ? "تأكيد إلغاء الزيارة" : "Confirm visit cancellation"}>
                          <p>{isAr ? "اطلب من الاستقبال إلغاء هذه الزيارة المؤكدة. تبقى الزيارة مجدولة حتى تراجع العيادة طلبك." : "Ask reception to cancel this confirmed visit. The visit remains scheduled until the clinic reviews your request."}</p>
                          <div className="next-visit-actions">
                            <button className="button button-secondary" type="button" onClick={() => setConfirmCancel(false)} disabled={isCancelling}>
                              {isAr ? "الإبقاء على الزيارة" : "Keep visit"}
                            </button>
                            <form action={cancelAction} onSubmit={handleCancelSubmit}>
                              <input type="hidden" name="appointmentId" value={nextVisit.id} />
                              <button className="button next-visit-cancel-confirm" type="submit" disabled={isCancelling}>
                                {isCancelling ? (isAr ? "جارٍ إرسال الطلب…" : "Sending request…") : (isAr ? "طلب إلغاء" : "Request cancellation")}
                              </button>
                            </form>
                          </div>
                        </div>
                      ) : (
                        <button className="button next-visit-cancel" type="button" onClick={() => setConfirmCancel(true)}>
                          {isAr ? "طلب إلغاء" : "Request cancellation"}
                        </button>
                      )}
                      {cancelState.error && <p className="next-visit-error" role="alert">{cancelState.error}</p>}
                    </>
                  ) : (
                    !cancelState.cancellationRequested && (
                      <p>No upcoming confirmed visit is linked to this account. Contact reception if you expected one.</p>
                    )
                  )}
                </>
              )}
            </section>
          </div>

          <div className="contact-form-wrap">
            <form className="contact-form appointment-reservation-form" noValidate onSubmit={handleSubmit}>
              <div className="contact-form-header">
                <h3>{step === 0 ? (isAr ? "طلب موعد" : "Request an appointment") : step === 1 ? (isAr ? "بيانات التواصل" : "Your contact details") : (isAr ? "تم استلام الطلب" : "Request received")}</h3>
                <p>{step === 0 ? (isAr ? "اختر وقتاً من المواعيد المتاحة حالياً في العيادة خلال الـ 14 يوماً القادمة." : "Choose a time from the clinic’s current availability for the next 14 days.") : step === 1 ? (isAr ? "شاركنا اسمك وأفضل رقم للتواصل معك." : "Share your name and the best number for the clinic to reach you.") : (isAr ? "طلبك الآن بانتظار مراجعة العيادة." : "Your request is now waiting for clinic review.")}</p>
              </div>

              <div className="appointment-step-indicator" aria-label={isAr ? `الخطوة ${step + 1} من 3` : `Step ${step + 1} of 3`}>
                {[0, 1, 2].map((item) => <span className={item <= step ? "is-current" : ""} key={item} />)}
              </div>

              {step === 0 && <div className="appointment-step-content">
                <p className="appointment-step-label" id="appointment-time-heading">{isAr ? "الأوقات المتاحة · الـ 14 يوماً القادمة" : "Available times · next 14 days"}</p>
                {totalAvailable === 0 ? <div className="appointment-empty-state" role="status">
                  <p>{isAr ? "لا توجد أوقات متاحة خلال الأسبوعين القادمين." : "There are no free times listed for the next two weeks."}</p>
                  <a href={waLink(phone)} target="_blank" rel="noopener noreferrer">{isAr ? "تواصل مع العيادة عبر واتساب" : "Contact the clinic on WhatsApp"} <ArrowUpRight /></a>
                </div> : <div className="appointment-days" aria-labelledby="appointment-time-heading">
                  {availability.map((day, index) => {
                    const dayAvailable = day.slots.filter((slot) => !slot.booked).length;
                    return <details className="appointment-day" key={day.date} open={index === 0}>
                      <summary>
                        <span><strong>{day.weekday}</strong><small>{formatDate(day.date)}</small></span>
                        <span className="appointment-day-count">{day.closed ? (isAr ? "مغلق" : "Closed") : isAr ? `${dayAvailable} متاح` : `${dayAvailable} free`}</span>
                      </summary>
                      {day.closed || day.slots.length === 0 ? <p className="appointment-day-empty">{isAr ? "العيادة مغلقة في هذا اليوم." : "Clinic is closed this day."}</p> : <div className="appointment-time-grid" aria-label={isAr ? `مواعيد ${formatDate(day.date)}` : `Appointment times for ${formatDate(day.date)}`}>
                        {day.slots.map((slot) => {
                          const isSelected = selectedTime?.date === day.date && selectedTime.time === slot.time;
                          return <button
                            className={`appointment-time-option${slot.booked ? " is-unavailable" : ""}${isSelected ? " is-selected" : ""}`}
                            type="button"
                            key={slot.time}
                            disabled={slot.booked}
                            aria-pressed={isSelected}
                            aria-label={`${formatTimeRange(slot.time)}${slot.booked ? ", unavailable" : ", available"}`}
                            onClick={() => { setSelectedTime({ date: day.date, time: slot.time }); setSelectionError(""); }}
                          >{formatTimeRange(slot.time)}{slot.booked && <span>Unavailable</span>}</button>;
                        })}
                      </div>}
                    </details>;
                  })}
                </div>}
                {selectionError && <p className="appointment-selection-error" role="alert">{selectionError}</p>}
                {selectedTime && <p className="appointment-selected-summary">Selected: <strong>{formatDate(selectedTime.date)} at {formatTimeRange(selectedTime.time)}</strong></p>}
                <button className="button button-primary submit-button" type="submit">Next <ArrowUpRight /></button>
              </div>}

              {step === 1 && <div className="appointment-step-content">
                <p className="appointment-selected-summary">Requested time: <strong>{selectedTime ? `${formatDate(selectedTime.date)} at ${formatTimeRange(selectedTime.time)}` : "Choose a time"}</strong></p>
                <label className="field">
                  <span>Your full name <span className="required-indicator">Required</span></span>
                  <input name="name" autoComplete="name" placeholder="Your name" minLength={2} maxLength={100} required />
                </label>
                <label className="field">
                  <span>Phone / WhatsApp <span className="required-indicator">Required</span></span>
                  <input name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" maxLength={30} required />
                </label>
                <label className="field">
                  <span>{isAr ? "طبيب الأسنان المفضل" : "Preferred dentist"} <span className="required-indicator">{isAr ? "اختياري" : "Optional"}</span></span>
                  <select name="preferredDoctorId" defaultValue={initialDoctorId}>
                    <option value="">{isAr ? "لا يوجد تفضيل" : "No preference"}</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Additional notes <span className="required-indicator">Optional</span></span>
                  <textarea name="notes" rows={4} maxLength={1000} placeholder="Share a little about what you need. Please avoid sensitive health records." />
                </label>
                <div className="appointment-form-actions">
                  <button className="appointment-back-button" type="button" onClick={() => setStep(0)}>Back</button>
                  <button className="button button-primary submit-button" type="submit" disabled={reservationPending}>
                    {reservationPending ? "Sending request…" : "Send appointment request"} <ArrowUpRight />
                  </button>
                </div>
                {reservationError && <p className="appointment-selection-error" role="alert">{reservationError}</p>}
              </div>}

              {step === 2 && <div className="appointment-step-content appointment-whatsapp-review" role="status" aria-live="polite">
                <div className="appointment-request-summary">
                  <h4>{reservationSubmitted ? "Appointment request received" : "Request status"}</h4>
                  <p>{selectedTime && <>{formatDate(selectedTime.date)} at {formatTimeRange(selectedTime.time)}</>}</p>
                  {preferredDoctorName && <p>Preferred dentist: {preferredDoctorName}</p>}
                </div>
                <p>The clinic has received your request. The appointment is not confirmed until staff approve it.</p>
                <p className="appointment-confirmation-note">If WhatsApp opens, review the draft and tap Send. If a new tab was blocked, use the button below.</p>
                {reservationWhatsAppFallback && (
                  <a
                    className="button button-secondary whatsapp-reception-fallback"
                    href={reservationWhatsAppFallback}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open WhatsApp to notify reception <ArrowUpRight />
                  </a>
                )}
                {accountLinked ? (
                  <p className="appointment-confirmation-note">You can review request status and opt in to in-app appointment updates in your account.</p>
                ) : (
                  <p className="appointment-confirmation-note">Sign in with the account linked to your patient record to review appointment updates. In-app updates do not send messages outside the portal.</p>
                )}
                <Link className="button button-primary submit-button" href={accountLinked ? "/account" : "/sign-in?redirect_url=%2Faccount"}>
                  {accountLinked ? "Open your account" : "Sign in to view your account"} <ArrowUpRight />
                </Link>
              </div>}

              <p className="form-footnote appointment-form-footnote">
                <span className="demo-dot" aria-hidden="true" />
                Requests are saved for clinic review. In-app updates are available to patients who sign in and opt in.
              </p>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}




