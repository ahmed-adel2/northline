import { auth } from "@clerk/nextjs/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import {
  appointmentReservations,
  appointments,
  getDb,
  patientNotifications,
} from "@/db";
import { isNorthlineOrgMember } from "@/lib/auth";
import { addDays, currentClinicTime, fmtDate, fmtDateTime, fmtTime, todayISO } from "@/lib/format";
import { getCurrentPatientAccount } from "@/lib/patient-account";
import { getPublicClinicSettings } from "@/lib/public-clinic-settings";
import { MarkPatientNotificationRead, PatientNotificationPreference } from "./account-actions-client";
import { getPublicLocale } from "@/lib/public-locale";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account — Northline Dental Clinic" };

const CLINIC_TIME_ZONE = process.env.NEXT_PUBLIC_CLINIC_TZ ?? "Africa/Cairo";
const CLINIC_WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en", {
  timeZone: CLINIC_TIME_ZONE,
  weekday: "long",
});
const UTC_WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en", {
  timeZone: "UTC",
  weekday: "long",
});

function formatNoticeDate(value: Date) {
  return `${CLINIC_WEEKDAY_FORMATTER.format(value)}, ${fmtDateTime(value)}`;
}

function weekdayForDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return UTC_WEEKDAY_FORMATTER.format(date);
}

function formatAppointmentDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const formattedDate = fmtDate(value);
  if (!match) return formattedDate;
  const weekday = weekdayForDate(Number(match[1]), Number(match[2]), Number(match[3]));
  return weekday ? `${weekday}, ${formattedDate}` : formattedDate;
}

function formatDateMentions(message: string) {
  return message.replace(/\b(\d{2})-(\d{2})-(\d{4})\b/g, (formatted, day, month, year) => {
    const weekday = weekdayForDate(Number(year), Number(month), Number(day));
    return weekday ? `${weekday}, ${formatted}` : formatted;
  });
}

function getPostVisitTips(procedure: string, isAr: boolean): { heading: string; tips: string[] } {
  const lower = procedure.toLowerCase();
  if (lower.includes("extract") || lower.includes("خلع")) {
    return isAr
      ? {
          heading: "نصائح ما بعد الخلع",
          tips: [
            "اضغط برفق على الشاش لمدة ٣٠ إلى ٤٥ دقيقة.",
            "تجنب المضمضة الشديدة أو استخدام الشاليموه لمدة ٢٤ ساعة.",
            "تناول أطعمة طرية وباردة وتجنب السوائل الساخنة في اليوم الأول.",
          ],
        }
      : {
          heading: "After your extraction",
          tips: [
            "Keep gentle pressure on the gauze for 30–45 minutes.",
            "Avoid vigorous rinsing, spitting, or using a straw for 24 hours.",
            "Choose cool, soft foods and avoid hot drinks today.",
          ],
        };
  }
  if (lower.includes("rct") || lower.includes("root canal") || lower.includes("عصب")) {
    return isAr
      ? {
          heading: "نصائح بعد علاج العصب",
          tips: [
            "تجنب المضغ على السن المعالج حتى تركيب التاج أو الحشوة النهائية.",
            "بعض الانزعاج البسيط طبيعي خلال ٤٨ ساعة ويمكن التحكم به حسب إرشادات طبيبك.",
            "تواصل معنا فوراً إذا زاد الألم أو لاحظت تورماً.",
          ],
        }
      : {
          heading: "After your root canal",
          tips: [
            "Avoid chewing hard food on the treated tooth until the final restoration is placed.",
            "Mild soreness for 24–48 hours is normal; follow your dentist's pain-relief guidance.",
            "Contact reception if pain worsens or swelling appears.",
          ],
        };
  }
  if (lower.includes("whiten") || lower.includes("تبييض")) {
    return isAr
      ? {
          heading: "نصائح بعد التبييض",
          tips: [
            "تجنب القهوة والشاي والمشروبات الملونة والتدخين لمدة ٤٨ ساعة.",
            "اشرب الماء بكثرة وتناول أطعمة فاتحة اللون.",
            "إذا شعرت بحساسية مؤقتة، استخدم معجوناً للأسنان الحساسة.",
          ],
        }
      : {
          heading: "After your whitening visit",
          tips: [
            "Avoid coffee, tea, dark sauces, and smoking for the next 48 hours.",
            "Drink plenty of water and stick to light-colored foods.",
            "Use a sensitivity toothpaste if your teeth feel mildly sensitive.",
          ],
        };
  }
  if (lower.includes("crown") || lower.includes("veneer") || lower.includes("تاج") || lower.includes("فينير")) {
    return isAr
      ? {
          heading: "نصائح بعد التركيبة أو الفينير",
          tips: [
            "تجنب الأطعمة اللزجة أو القاسية جداً في أول ٢٤ ساعة.",
            "حافظ على تنظيف الأسنان بالفرشاة والخيط برفق حول الحواف.",
            "تواصل معنا إذا شعرت بأن الإطباق غير مريح أو مرتفع.",
          ],
        }
      : {
          heading: "Caring for your restoration",
          tips: [
            "Avoid sticky or very hard foods for the first 24 hours.",
            "Brush twice daily and floss gently around the edges.",
            "Let reception know if your bite feels uneven once numbness wears off.",
          ],
        };
  }
  if (lower.includes("clean") || lower.includes("scaling") || lower.includes("polish") || lower.includes("تنظيف") || lower.includes("جير")) {
    return isAr
      ? {
          heading: "نصائح بعد تنظيف الأسنان",
          tips: [
            "انتظر ٣٠ دقيقة قبل تناول الأطعمة أو المشروبات الملونة.",
            "استمر في التنظيف مرتين يومياً واستخدام خيط الأسنان.",
            "ننصح بزيارة متابعة كل ٦ أشهر للحفاظ على صحة اللثة.",
          ],
        }
      : {
          heading: "After your cleaning",
          tips: [
            "Wait 30 minutes before eating or drinking dark beverages.",
            "Brush twice daily and floss gently to protect your gums.",
            "Plan your next routine hygiene visit in 6 months.",
          ],
        };
  }
  return isAr
    ? {
        heading: "نصائح العناية بعد الزيارة",
        tips: [
          "انتظر حتى يزول أثر التخدير قبل تناول الطعام لتجنب عض الشفاه أو الخد.",
          "حافظ على روتين التنظيف اليومي بالفرشاة والخيط.",
          "تواصل مع الاستقبال في أي وقت إذا كان لديك أي سؤال حول تعافيك.",
        ],
      }
    : {
        heading: "Post-visit care check-in",
        tips: [
          "Wait until any numbness wears off before eating to avoid biting your cheek or lip.",
          "Keep up gentle brushing twice a day and daily flossing.",
          "Message reception anytime if you have questions about your recovery.",
        ],
      };
}

function appointmentStatus(status: string, cancellationRequestedAt: Date | null, isAr: boolean) {
  if (cancellationRequestedAt) return isAr ? "طلب الإلغاء قيد المراجعة" : "Cancellation awaiting review";
  if (status === "confirmed") return isAr ? "مؤكد" : "Confirmed";
  if (status === "scheduled") return isAr ? "مجدول" : "Scheduled";
  if (status === "checked-in") return isAr ? "تم تسجيل الحضور" : "Checked in";
  if (status === "in-progress") return isAr ? "قيد الزيارة" : "In progress";
  if (status === "completed") return isAr ? "مكتمل" : "Completed";
  if (status === "no-show") return isAr ? "لم يحضر" : "No-show";
  if (status === "cancelled") return isAr ? "ملغي" : "Cancelled";
  return isAr ? "تحديث" : "Update";
}

export default async function AccountPage() {
  const { userId, orgId, orgSlug } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=/account");
  if (await isNorthlineOrgMember(userId, orgId, orgSlug)) notFound();

  const db = getDb();
  const [settings, account, locale] = await Promise.all([
    getPublicClinicSettings(),
    getCurrentPatientAccount(),
    getPublicLocale(),
  ]);
  const loyaltyEnabled = settings.loyaltyEnabled;
  const patient = account.patient;

  const today = todayISO();
  const clinicTime = currentClinicTime();
  const now = new Date();
  const [appointmentRows, reservationRows, notificationRows] = patient
    ? await Promise.all([
        db.select({
          id: appointments.id,
          date: appointments.apptDate,
          time: appointments.startTime,
          status: appointments.status,
          procedure: appointments.procedure,
          doctorId: appointments.doctorId,
          cancellationRequestedAt: appointments.cancellationRequestedAt,
        }).from(appointments)
          .where(eq(appointments.patientId, patient.id))
          .orderBy(desc(appointments.apptDate), desc(appointments.startTime))
          .limit(100),
        db.select({
          id: appointmentReservations.id,
          date: appointmentReservations.requestedDate,
          time: appointmentReservations.requestedTime,
          status: appointmentReservations.status,
          createdAt: appointmentReservations.createdAt,
        }).from(appointmentReservations)
          .where(eq(appointmentReservations.patientId, patient.id))
          .orderBy(desc(appointmentReservations.createdAt))
          .limit(50),
        db.select({
          id: patientNotifications.id,
          title: patientNotifications.title,
          message: patientNotifications.message,
          scheduledAt: patientNotifications.scheduledAt,
          readAt: patientNotifications.readAt,
          createdAt: patientNotifications.createdAt,
        }).from(patientNotifications)
          .where(and(
            eq(patientNotifications.patientId, patient.id),
            isNull(patientNotifications.cancelledAt),
          ))
          .orderBy(desc(patientNotifications.createdAt))
          .limit(20),
      ])
    : [[], [], []];

  const nextVisitRows = appointmentRows
    .filter((visit) =>
      visit.status === "confirmed" &&
      (visit.date > today || (visit.date === today && visit.time > clinicTime)),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .slice(0, 10);

  const requestRows = reservationRows
    .filter((request) => request.status === "pending")
    .slice(0, 10);

  const declinedReservationRows = reservationRows
    .filter((request) => request.status === "declined")
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    .slice(0, 10);

  const cancelledVisitRows = appointmentRows
    .filter((visit) => visit.status === "cancelled")
    .slice(0, 10);

  const pastVisitRows = appointmentRows
    .filter((visit) =>
      visit.status !== "cancelled" &&
      (visit.status === "checked-in" ||
        visit.status === "in-progress" ||
        visit.status === "completed" ||
        visit.date < today ||
        (visit.date === today && visit.time <= clinicTime)),
    )
    .slice(0, 10);

  const rejectedVisits = [
    ...declinedReservationRows.map((visit) => ({ ...visit, kind: "declined" as const })),
    ...cancelledVisitRows.map((visit) => ({ ...visit, kind: "cancelled" as const })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    .slice(0, 10);
  const isAr = locale === "ar";
  const careCutoff = addDays(today, -7);
  const recentCareVisit = pastVisitRows.find(
    (visit) =>
      (visit.status === "completed" || visit.status === "in-progress" || visit.status === "checked-in") &&
      visit.date >= careCutoff,
  );
  const careTips = recentCareVisit ? getPostVisitTips(recentCareVisit.procedure, isAr) : null;

  return (
    <>
      <section
        className={`page-hero patient-account-hero${patient && loyaltyEnabled ? " has-loyalty-balance" : ""}`}
        aria-labelledby="account-title"
      >
        <div className="page-hero-copy">
          <h1 id="account-title">{isAr ? "الحساب" : "Account"}</h1>
          <p className="hero-description">
            {patient
              ? isAr
                ? `مرحباً، ${patient.fullName}. راجع مواعيدك وطلباتك ورسائل العيادة.`
                : `Welcome, ${patient.fullName}. Review your appointment dates, requests, and clinic messages.`
              : isAr
                ? "سجّل الدخول ببيانات التواصل المرتبطة بملفك الطبي لعرض حسابك."
                : "Sign in with the contact details linked to your patient record to view your account."}
          </p>
        </div>
        {patient && loyaltyEnabled && (
          <section className="loyalty-balance" aria-label={isAr ? "رصيد نقاط الولاء" : "Your loyalty points balance"}>
            <span className="loyalty-balance-label">{isAr ? "نقاط الولاء" : "Loyalty points"}</span>
            <p className="loyalty-balance-value">{patient.loyaltyPoints.toLocaleString(isAr ? "ar-EG" : "en-EG")}</p>
            <span className="loyalty-balance-unit">{isAr ? "نقطة" : patient.loyaltyPoints === 1 ? "point" : "points"}</span>
          </section>
        )}
      </section>

      <section className="patient-account-details section-wrap patient-account-content" aria-labelledby="account-details-title">
        {!patient ? (
          <div className="patient-account-copy">
            <h2 id="account-details-title">{isAr ? "الحساب غير مرتبط" : "Account not linked"}</h2>
            <p>
              {isAr
                ? "لم نتمكن من مطابقة تسجيل الدخول هذا مع ملف مريض. تأكد من أن بريدك الإلكتروني أو رقم هاتفك الموثق هو المسجل لدى العيادة، أو تواصل مع الاستقبال للمساعدة."
                : "We could not securely match this sign-in to a patient record. Check that your verified email or phone is the one the clinic has on file, or contact reception for help."}
            </p>
            <a className="button button-primary" href="/contact">{isAr ? "تواصل مع العيادة" : "Contact the clinic"}</a>
          </div>
        ) : (
          <>
            <div className="patient-account-copy">
              <h2 id="account-details-title">{isAr ? "مواعيدك وتحديثاتك" : "Your appointments and updates"}</h2>
              <p>
                {isAr
                  ? `يعرض هذا الحساب تواريخ وأوقات المواعيد وحالة الطلبات${loyaltyEnabled ? " ونقاط الولاء" : ""} والتحديثات داخل التطبيق. لا تُعرض السجلات السريرية أو الفواتير هنا.`
                  : `This account shows appointment dates and times, request status${loyaltyEnabled ? ", loyalty points" : ""} and in-app updates. Clinical and billing records are not shown here.`}
              </p>
              <PatientNotificationPreference enabled={patient.portalNotificationsEnabled} />
            </div>

            {careTips && recentCareVisit && (
              <section className="patient-account-section" aria-labelledby="patient-care-tips-title">
                <div className="patient-account-section-heading">
                  <h3 id="patient-care-tips-title">{careTips.heading}</h3>
                  <span>{formatAppointmentDate(recentCareVisit.date)}</span>
                </div>
                <ul className="patient-account-list">
                  {careTips.tips.map((tip) => (
                    <li key={tip}>
                      <div className="patient-notification-copy">
                        <p>{tip}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="patient-account-section" aria-labelledby="patient-requests-title">
              <div className="patient-account-section-heading">
                <h3 id="patient-requests-title">{isAr ? "طلبات المواعيد" : "Appointment requests"}</h3>
                <span>{requestRows.length} {isAr ? "طلب" : requestRows.length === 1 ? "request" : "requests"}</span>
              </div>
              {requestRows.length ? (
                <table className="patient-account-table">
                  <thead>
                    <tr>
                      <th scope="col">{isAr ? "التاريخ والوقت المطلوبان" : "Requested date & time"}</th>
                      <th scope="col">{isAr ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requestRows.map((request) => (
                      <tr key={request.id}>
                        <td>
                          <time dateTime={`${request.date}T${request.time}`}>
                            {formatAppointmentDate(request.date)} · {fmtTime(request.time)}
                          </time>
                        </td>
                        <td>
                          <span className="patient-account-status" data-status="pending">
                            {isAr ? "بانتظار تأكيد العيادة" : "Waiting for clinic confirmation"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="patient-account-empty">{isAr ? "لا توجد طلبات مواعيد مرتبطة بحسابك." : "No appointment requests are linked to your account."}</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-visits-title">
              <div className="patient-account-section-heading">
                <h3 id="patient-visits-title">{isAr ? "الزيارات القادمة المعتمدة" : "Approved Next Visits"}</h3>
                <span>{nextVisitRows.length} {isAr ? "زيارة" : nextVisitRows.length === 1 ? "visit" : "visits"}</span>
              </div>
              {nextVisitRows.length ? (
                <table className="patient-account-table">
                  <thead>
                    <tr>
                      <th scope="col">{isAr ? "تاريخ ووقت الزيارة" : "Visit date & time"}</th>
                      <th scope="col">{isAr ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nextVisitRows.map((visit) => (
                      <tr key={visit.id}>
                        <td>
                          <time dateTime={`${visit.date}T${visit.time}`}>
                            {formatAppointmentDate(visit.date)} · {fmtTime(visit.time)}
                          </time>
                        </td>
                        <td>
                          <span className="patient-account-status" data-status={visit.cancellationRequestedAt ? "pending" : "confirmed"}>
                            {appointmentStatus(visit.status, visit.cancellationRequestedAt, isAr)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="patient-account-empty">{isAr ? "لا توجد زيارات قادمة معتمدة." : "No approved upcoming visits."}</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-rejected-title">
              <div className="patient-account-section-heading">
                <h3 id="patient-rejected-title">{isAr ? "المواعيد المرفوضة أو الملغاة" : "Rejected or cancelled appointments"}</h3>
                <span>{rejectedVisits.length} {isAr ? "زيارة" : rejectedVisits.length === 1 ? "visit" : "visits"}</span>
              </div>
              {rejectedVisits.length ? (
                <table className="patient-account-table">
                  <thead>
                    <tr>
                      <th scope="col">{isAr ? "تاريخ ووقت الزيارة" : "Visit date & time"}</th>
                      <th scope="col">{isAr ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rejectedVisits.map((visit) => (
                      <tr key={`${visit.kind}-${visit.id}`}>
                        <td>
                          <time dateTime={`${visit.date}T${visit.time}`}>
                            {formatAppointmentDate(visit.date)} · {fmtTime(visit.time)}
                          </time>
                        </td>
                        <td>
                          <span className="patient-account-status" data-status="cancelled">
                            {visit.kind === "declined"
                              ? isAr ? "تم رفض الطلب" : "Request declined"
                              : isAr ? "ملغي" : "Cancelled"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="patient-account-empty">{isAr ? "لا توجد مواعيد مرفوضة أو ملغاة." : "No rejected or cancelled appointments."}</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-past-visits-title">
              <div className="patient-account-section-heading">
                <h3 id="patient-past-visits-title">{isAr ? "الزيارات السابقة" : "Past visits"}</h3>
                <span>{pastVisitRows.length} {isAr ? "زيارة" : pastVisitRows.length === 1 ? "visit" : "visits"}</span>
              </div>
              {pastVisitRows.length ? (
                <table className="patient-account-table patient-account-table-past">
                  <thead>
                    <tr>
                      <th scope="col">{isAr ? "تاريخ ووقت الزيارة" : "Visit date & time"}</th>
                      <th scope="col">{isAr ? "الحالة" : "Status"}</th>
                      <th scope="col" className="patient-account-rebook-cell">{isAr ? "إعادة الحجز" : "Rebook"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastVisitRows.map((visit) => {
                      const rebookParams = new URLSearchParams();
                      if (visit.procedure) rebookParams.set("reason", visit.procedure);
                      if (visit.doctorId) rebookParams.set("doctor", visit.doctorId);
                      const rebookHref = `/contact?${rebookParams.toString()}`;
                      return (
                        <tr key={visit.id}>
                          <td>
                            <time dateTime={`${visit.date}T${visit.time}`}>
                              {formatAppointmentDate(visit.date)} · {fmtTime(visit.time)}
                            </time>
                          </td>
                          <td>
                            <span className="patient-account-status" data-status={visit.status}>
                              {appointmentStatus(visit.status, visit.cancellationRequestedAt, isAr)}
                            </span>
                          </td>
                          <td className="patient-account-rebook-cell">
                            <a className="patient-account-rebook-btn" href={rebookHref}>
                              {isAr ? "احجز مرة أخرى" : "Book again"}
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : <p className="patient-account-empty">{isAr ? "لا توجد زيارات سابقة." : "No past visits."}</p>}
            </section>

            <section className="patient-account-section" aria-labelledby="patient-notifications-title">
              <div className="patient-account-section-heading">
                <h3 id="patient-notifications-title">{isAr ? "التحديثات داخل التطبيق" : "In-app updates"}</h3>
                <span>{notificationRows.length} {isAr ? "تحديث" : notificationRows.length === 1 ? "update" : "updates"}</span>
              </div>
              {notificationRows.length ? (
                <ul className="patient-account-list patient-notification-list">
                  {notificationRows.map((notice) => {
                    const scheduled = notice.scheduledAt && notice.scheduledAt > now;
                    return (
                      <li key={notice.id}>
                        <div className="patient-notification-copy">
                          <strong>{notice.title}</strong>
                          <p>{formatDateMentions(notice.message)}</p>
                          <span>
                            {scheduled
                              ? isAr
                                ? `مجدول في ${formatNoticeDate(notice.scheduledAt!)}`
                                : `Scheduled for ${formatNoticeDate(notice.scheduledAt!)}`
                              : notice.readAt
                                ? isAr ? "تمت المشاهدة" : "Viewed"
                                : isAr ? "تم الاستلام" : "Received"}
                          </span>
                        </div>
                        <div className="patient-notification-meta">
                          <time dateTime={notice.createdAt.toISOString()}>
                            {formatNoticeDate(notice.createdAt)}
                          </time>
                          {!scheduled && !notice.readAt && (
                            <MarkPatientNotificationRead notificationId={notice.id} />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="patient-account-empty">{isAr ? "لا توجد تحديثات داخل التطبيق بعد." : "No in-app updates yet."}</p>}
            </section>
          </>
        )}
      </section>
    </>
  );
}
