"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicLocale } from "@/lib/public-locale";

const COOKIE_NAME = "northline_public_locale";

type PublicLocaleContextValue = {
  locale: PublicLocale;
  isAr: boolean;
  toggleLocale: () => void;
  setLocale: (next: PublicLocale) => void;
};

const PublicLocaleContext = createContext<PublicLocaleContextValue>({
  locale: "en",
  isAr: false,
  toggleLocale: () => {},
  setLocale: () => {},
});

function applyDocumentLocale(locale: PublicLocale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale === "ar" ? "ar" : "en";
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

export function PublicLocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: PublicLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<PublicLocale>(initialLocale);
  const router = useRouter();

  useEffect(() => {
    applyDocumentLocale(locale);
    return () => {
      // Restore default LTR/EN when leaving the public routes (e.g. navigating to /dashboard)
      if (typeof document !== "undefined") {
        document.documentElement.lang = "en";
        document.documentElement.dir = "ltr";
      }
    };
  }, [locale]);

  const setLocale = (next: PublicLocale) => {
    setLocaleState(next);
    document.cookie = `${COOKIE_NAME}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    applyDocumentLocale(next);
    router.refresh();
  };

  const toggleLocale = () => {
    setLocale(locale === "ar" ? "en" : "ar");
  };

  return (
    <PublicLocaleContext.Provider
      value={{
        locale,
        isAr: locale === "ar",
        toggleLocale,
        setLocale,
      }}
    >
      <div className="public-locale-root" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
        {children}
      </div>
    </PublicLocaleContext.Provider>
  );
}

export function usePublicLocale() {
  return useContext(PublicLocaleContext);
}
