"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import "@/app/home.css";
import { PageHeroVisual } from "@/components/public/page-hero-visual";
import {
  ArrowUpRight as BaseArrowUpRight,
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  WhatsAppIcon as BaseWhatsAppIcon,
} from "@/components/icons";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { waLink } from "@/lib/format";

export type ContactAvailabilityDay = {
  date: string;
  weekday: string;
  closed: boolean;
  slots: { time: string; booked: boolean }[];
};

type SelectedTime = { date: string; time: string };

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
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function formatTime(time: string) {
  return new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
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

export function ContactClient({
  phone,
  email,
  address,
  availability,
}: {
  phone: string;
  email: string;
  address: string;
  availability: ContactAvailabilityDay[];
}) {
  const [step, setStep] = useState(0);
  const [selectedTime, setSelectedTime] = useState<SelectedTime | null>(null);
  const [selectionError, setSelectionError] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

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

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const patientPhone = String(formData.get("phone") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();
    const message = [
      "Hello, I would like to request an appointment.",
      `Requested time: ${formatDate(selectedTime!.date)} at ${formatTimeRange(selectedTime!.time)}`,
      `Name: ${name}`,
      `Phone / WhatsApp: ${patientPhone}`,
      notes ? `Additional notes: ${notes}` : "",
    ].filter(Boolean).join("\n");
    setWhatsAppUrl(waLink(phone, message));
    setStep(2);
  }

  const totalAvailable = availability.reduce(
    (count, day) => count + day.slots.filter((slot) => !slot.booked).length,
    0,
  );

  return (
    <>
      <section className="page-hero" aria-labelledby="page-title">
        <div className="page-hero-copy">
          <p className="hero-location"><span aria-hidden="true" /> Direct clinic desk</p>
          <h1 id="page-title">Start a conversation.</h1>
          <p className="hero-description">
            Whether you are booking a routine hygiene check, consulting on treatment plans, or have questions about care — we are here to help.
          </p>
        </div>
        <PageHeroVisual src="/images/hero-contact.jpg" />
      </section>

      <section className="contact-section section-wrap animate-fade-in-up delay-300" aria-labelledby="contact-title">
        <div className="contact-grid">
          <div className="contact-info">
            <div className="contact-info-header">
              <h2 id="contact-title">Connect directly with our care team</h2>
              <p className="contact-lead">
                Reach us via your preferred channel. We respond promptly during clinical hours with clear guidance and unhurried answers.
              </p>
            </div>

            <ul className="contact-details-list" role="list">
              <li>
                <a href={`tel:${phone}`} className="contact-card-item" aria-label={`Call clinic at ${phone}`}>
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><PhoneIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">Direct phone line</span>
                      <span className="contact-card-value">{phone}</span>
                    </div>
                  </div>
                  <div className="contact-card-action">
                    <button type="button" className={`contact-action-btn ${copiedKey === "phone" ? "copied" : ""}`} onClick={(e) => handleCopy(phone, "phone", e)} title="Copy phone number">
                      {copiedKey === "phone" ? <><CheckIcon /> Copied</> : <><CopyIcon /> Copy</>}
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
                      <span className="contact-card-label">Email inquiries</span>
                      <span className="contact-card-value">{email}</span>
                    </div>
                  </div>
                  <div className="contact-card-action">
                    <button type="button" className={`contact-action-btn ${copiedKey === "email" ? "copied" : ""}`} onClick={(e) => handleCopy(email, "email", e)} title="Copy email address">
                      {copiedKey === "email" ? <><CheckIcon /> Copied</> : <><CopyIcon /> Copy</>}
                    </button>
                    <ArrowUpRight />
                  </div>
                </a>
              </li>
              <li>
                <a href={waLink(phone)} target="_blank" rel="noopener noreferrer" className="contact-card-item" aria-label="Chat on WhatsApp with clinic reception">
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><WhatsAppIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">WhatsApp Instant <span className="live-badge">Fast reply</span></span>
                      <span className="contact-card-value">Open WhatsApp Chat</span>
                    </div>
                  </div>
                  <div className="contact-card-action"><ArrowUpRight /></div>
                </a>
              </li>
              <li>
                <a href={googleMapsSearchUrl(address)} target="_blank" rel="noopener noreferrer" className="contact-card-item" aria-label="View clinic location on Google Maps">
                  <div className="contact-card-main">
                    <div className="contact-icon-bubble"><MapPinIcon /></div>
                    <div className="contact-card-text">
                      <span className="contact-card-label">Clinic Location</span>
                      <span className="contact-card-value">{address}</span>
                    </div>
                  </div>
                  <div className="contact-card-action"><ArrowUpRight /></div>
                </a>
              </li>
            </ul>

            <section className="contact-social-section" aria-labelledby="contact-social-title">
              <h3 id="contact-social-title">Follow Northline</h3>
              <p>Find clinic updates and news on social media.</p>
              <ul className="social-list" aria-label="Social media links">
                <li><a className="social-button" href="https://example.com/northline/facebook" target="_blank" rel="noopener noreferrer"><FacebookIcon /> Facebook</a></li>
                <li><a className="social-button" href="https://example.com/northline/instagram" target="_blank" rel="noopener noreferrer"><InstagramIcon /> Instagram</a></li>
                <li><a className="social-button" href="https://example.com/northline/linkedin" target="_blank" rel="noopener noreferrer"><LinkedInIcon /> LinkedIn</a></li>
              </ul>
            </section>
          </div>

          <div className="contact-form-wrap">
            <form className="contact-form appointment-reservation-form" noValidate onSubmit={handleSubmit}>
              <div className="contact-form-header">
                <h3>{step === 0 ? "Reserve an appointment" : step === 1 ? "Your contact details" : "Send your request on WhatsApp"}</h3>
                <p>{step === 0 ? "Choose a time from the clinic’s current availability for the next 14 days." : step === 1 ? "Share your name and the best number for the clinic to reach you." : "Review your request, then open WhatsApp to send it to the clinic."}</p>
              </div>

              <div className="appointment-step-indicator" aria-label={`Step ${step + 1} of 3`}>
                {[0, 1, 2].map((item) => <span className={item <= step ? "is-current" : ""} key={item} />)}
              </div>

              {step === 0 && <div className="appointment-step-content">
                <p className="appointment-step-label" id="appointment-time-heading">Available times · next 14 days</p>
                {totalAvailable === 0 ? <div className="appointment-empty-state" role="status">
                  <p>There are no free times listed for the next two weeks.</p>
                  <a href={waLink(phone)} target="_blank" rel="noopener noreferrer">Contact the clinic on WhatsApp <ArrowUpRight /></a>
                </div> : <div className="appointment-days" aria-labelledby="appointment-time-heading">
                  {availability.map((day, index) => {
                    const dayAvailable = day.slots.filter((slot) => !slot.booked).length;
                    return <details className="appointment-day" key={day.date} open={index === 0}>
                      <summary>
                        <span><strong>{day.weekday}</strong><small>{formatDate(day.date)}</small></span>
                        <span className="appointment-day-count">{day.closed ? "Closed" : `${dayAvailable} free`}</span>
                      </summary>
                      {day.closed || day.slots.length === 0 ? <p className="appointment-day-empty">Clinic is closed this day.</p> : <div className="appointment-time-grid" aria-label={`Appointment times for ${formatDate(day.date)}`}>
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
                  <span>Additional notes <span className="required-indicator">Optional</span></span>
                  <textarea name="notes" rows={4} maxLength={1000} placeholder="Share a little about what you need. Please avoid sensitive health records." />
                </label>
                <div className="appointment-form-actions">
                  <button className="appointment-back-button" type="button" onClick={() => setStep(0)}>Back</button>
                  <button className="button button-primary submit-button" type="submit">Next <ArrowUpRight /></button>
                </div>
              </div>}

              {step === 2 && <div className="appointment-step-content appointment-whatsapp-review" role="status" aria-live="polite">
                <div className="appointment-request-summary">
                  <h4>Appointment time requested</h4>
                  <p>{selectedTime && <>{formatDate(selectedTime.date)} at {formatTimeRange(selectedTime.time)}</>}</p>
                </div>
                <p>WhatsApp will open with your name, phone number, requested time, and any notes. Tap Send in WhatsApp to deliver your request.</p>
                <p className="appointment-confirmation-note">This time is not reserved until the clinic confirms it. Confirmed appointments in the clinic calendar will no longer appear as free.</p>
                <a className="button button-primary submit-button" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">Open WhatsApp and send <ArrowUpRight /></a>
                <button className="appointment-back-button appointment-edit-button" type="button" onClick={() => setStep(1)}>Edit details</button>
              </div>}

              <p className="form-footnote appointment-form-footnote">
                <span className="demo-dot" aria-hidden="true" />
                Availability refreshes from this section whenever page is loaded. Requests are sent and confirmed through WhatsApp.
              </p>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}




