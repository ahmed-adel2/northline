import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import { WhatsAppChatButton } from "@/components/public/whatsapp-chat-button";
import { PublicLocaleProvider } from "@/components/public/public-locale-provider";
import { getPublicClinicSettings } from "@/lib/public-clinic-settings";
import { getPublicLocale } from "@/lib/public-locale";
import "@/app/home.css";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, locale] = await Promise.all([
    getPublicClinicSettings(),
    getPublicLocale(),
  ]);
  return (
    <PublicLocaleProvider initialLocale={locale}>
      <div id="page-top" aria-hidden="true" />
      <SiteHeader showPricelist={settings.publicPricelist} showPatientAccount />
      <main id="main-content" className="public-main">{children}</main>
      <SiteFooter
        showPricelist={settings.publicPricelist}
        clinicName={settings.clinicName}
        address={settings.address}
        phone={settings.phone}
        email={settings.email}
      />
      <WhatsAppChatButton phone={settings.phone} clinicName={settings.clinicName} />
    </PublicLocaleProvider>
  );
}
