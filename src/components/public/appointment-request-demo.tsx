"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, BrandSymbol } from "@/components/icons";
import { waLink } from "@/lib/format";
import { usePublicLocale } from "@/components/public/public-locale-provider";

const treatments = [
  { name: "Consultation", labelAr: "استشارة", image: "/images/case-3-before.jpg", alt: "Illustrative photo of a patient at a dental visit" },
  { name: "Crowns", labelAr: "تيجان الأسنان", image: "/images/case-6-after.jpg", alt: "crown treatment" },
  { name: "Implants", labelAr: "زراعة الأسنان", image: "/images/case-2-after.jpg", alt: "implant treatment" },
  { name: "Braces", labelAr: "تقويم الأسنان", image: "/images/case-5-after.jpg", alt: "orthodontic treatment" },
  { name: "Root canal", labelAr: "علاج الجذور", image: "/images/case-photo-before.jpg", alt: "root canal treatment" },
] as const;

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AppointmentRequestDemo({ clinicPhone }: { clinicPhone: string }) {
  const { isAr } = usePublicLocale();
  const [step, setStep] = useState(0);
  const [treatment, setTreatment] = useState<(typeof treatments)[number]["name"] | "">("Consultation");
  const [treatmentError, setTreatmentError] = useState("");
  const [nameError, setNameError] = useState("");
  const [whatsAppUrl, setWhatsAppUrl] = useState("");

  const selectedTreatment = treatments.find((item) => item.name === treatment);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0) {
      if (!treatment) {
        setTreatmentError(isAr ? "اختر نوع العلاج للمتابعة." : "Choose a treatment to continue.");
        return;
      }
      setTreatmentError("");
      setStep(1);
      return;
    }

    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const nameInput = form.elements.namedItem("name");
    if (name.length < 2) {
      const msg = isAr ? "أدخل حرفين على الأقل للاسم." : "Enter at least 2 characters for your name.";
      setNameError(msg);
      if (nameInput instanceof HTMLInputElement) {
        nameInput.setCustomValidity(msg);
        nameInput.focus();
      }
      return;
    }
    if (nameInput instanceof HTMLInputElement) nameInput.setCustomValidity("");
    setNameError("");
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const message = [
      "Hello, I would like to request an appointment.",
      treatment ? `Treatment: ${treatment}` : "",
      `Name: ${name}`,
      phone ? `Phone / WhatsApp: ${phone}` : "",
      email ? `Email: ${email}` : "",
      description ? `Notes: ${description}` : "",
    ].filter(Boolean).join("\n");
    setWhatsAppUrl(waLink(clinicPhone, message));
    setStep(2);
  }

  return (
    <section className="request-section" id="appointment-request" aria-labelledby="request-title">
      <div className="request-copy">
        <h2 id="request-title">{isAr ? "ابدأ بحوار." : "Start with a conversation."}</h2>
        <p>{isAr ? "أخبرنا بما تحتاج المساعدة فيه، وشاهد معاينة لطلب الموعد." : "Tell us what you would like help with, and preview how an appointment request could look."}</p>
      </div>
      <form className="request-form" noValidate onSubmit={handleSubmit} onInput={(event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement) target.setCustomValidity("");
        setNameError("");
      }}>
        <div className="form-heading">
          <span className="form-mark" aria-hidden="true"><BrandSymbol /></span>
          <div>
            <h3>{isAr ? "معاينة طلب الموعد" : "Appointment request preview"}</h3>
            <p>{isAr ? `الخطوة ${Math.min(step + 1, 2)} من 2` : `Step ${Math.min(step + 1, 2)} of 2`}</p>
          </div>
        </div>

        {step < 2 && <div className="request-progress" aria-label={isAr ? `الخطوة ${step + 1} من 2` : `Step ${step + 1} of 2`}><span className={step >= 0 ? "is-current" : ""} /><span className={step >= 1 ? "is-current" : ""} /></div>}

        {step === 0 && <div className="request-step-content">
          <p className="request-step-title" id="treatment-prompt">{isAr ? "بماذا يمكننا مساعدتك؟" : "What would you like help with?"}</p>
          <div className="treatment-picker">
            <div className="treatment-options" role="group" aria-labelledby="treatment-prompt">
              {treatments.map((item) => <button
                className={`treatment-option${treatment === item.name ? " is-selected" : ""}`}
                key={item.name}
                type="button"
                aria-pressed={treatment === item.name}
                onClick={() => { setTreatment(item.name); setTreatmentError(""); }}
              >{isAr ? item.labelAr : item.name}<span aria-hidden="true">{treatment === item.name ? "✓" : "＋"}</span></button>)}
            </div>
            <div className={`treatment-preview${selectedTreatment ? " has-selection" : ""}`} aria-live="polite">
              {selectedTreatment ? <>
                <Image src={selectedTreatment.image} alt={selectedTreatment.alt} fill sizes="(max-width: 767px) 80vw, 260px" />
                <span className="treatment-preview-caption">{isAr ? selectedTreatment.labelAr : selectedTreatment.name}</span>
              </> : <p>{isAr ? "اختر علاجاً لمعاينة الصورة." : "Select a treatment to see an example image."}</p>}
            </div>
          </div>
          {treatmentError && <p className="field-error" role="alert">{treatmentError}</p>}
          <button className="button button-primary submit-button" type="submit">{isAr ? "التالي" : "Next"} <ArrowUpRight /></button>
        </div>}

        {step === 1 && <div className="request-step-content">
          <p className="request-step-title">{isAr ? "بياناتك" : "Your details"}</p>
          <p className="request-selected-treatment">{isAr ? "العلاج: " : "Treatment: "}<strong>{isAr && selectedTreatment ? selectedTreatment.labelAr : treatment}</strong></p>
          <label className="field">
            <span>{isAr ? "الاسم" : "Your Name"}</span>
            <input name="name" autoComplete="name" placeholder={isAr ? "اكتب اسمك" : "Type your name"} maxLength={100} aria-invalid={nameError ? "true" : "false"} aria-describedby={nameError ? "request-name-error" : undefined} required />
            {nameError && <span id="request-name-error" className="field-error" role="alert">{nameError}</span>}
          </label>
          <div className="field-row">
            <label className="field">
              <span>{isAr ? "الهاتف / واتساب" : "Phone / WhatsApp"}</span>
              <input name="phone" type="tel" autoComplete="tel" placeholder={isAr ? "اكتب رقم الهاتف / واتساب" : "Type your Phone / WhatsApp number"} maxLength={30} required />
            </label>
            <label className="field">
              <span>{isAr ? "البريد الإلكتروني" : "Email Address"}<span className="required-indicator">{isAr ? "(اختياري)" : "(optional)"}</span></span>
              <input name="email" type="email" autoComplete="email" placeholder={isAr ? "اكتب بريدك الإلكتروني" : "Type your Email Address"} maxLength={254} />
            </label>
          </div>
          <label className="field">
            <span>{isAr ? "ملاحظات" : "Description"}</span>
            <textarea name="description" rows={3} maxLength={500} placeholder={isAr ? "هل هناك أي شيء تود إخبارنا به؟" : "Anything you would like us to know about?"} />
          </label>
          <div className="request-actions">
            <button className="request-back-button" type="button" onClick={() => setStep(0)}>{isAr ? "رجوع" : "Back"}</button>
            <button className="button button-primary submit-button" type="submit">{isAr ? "التالي" : "Next"} <ArrowUpRight /></button>
          </div>
        </div>}

        {step === 2 && <div className="request-step-content request-confirmation" role="status" aria-live="polite">
          <span className="request-confirmation-icon"><CheckIcon /></span>
          <h4>{isAr ? "أكّد طلبك عبر واتساب." : "Confirm your request on WhatsApp."}</h4>
          <p>{isAr ? "طلب الموعد جاهز. افتح واتساب وأرسله إلى العيادة لتأكيد الخطوة التالية." : "Your appointment request is ready. Open WhatsApp and send it to the clinic to confirm the next step."}</p>
          <div className="request-booking-cta">
            <h4>{isAr ? "راجع وأرسل طلبك" : "Review and send your request"}</h4>
            <p>{isAr ? "سيتم تضمين العلاج المختار وبيانات التواصل في الرسالة." : "Your selected treatment and contact details will be included in the message."}</p>
            <a className="button button-primary submit-button" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">{isAr ? "افتح واتساب وأرسل" : "Open WhatsApp and send"} <ArrowUpRight /></a>
          </div>
        </div>}
      </form>
    </section>
  );
}



