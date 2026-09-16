"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createStudyApp } from "./study-app";
import { preferredLanguage, type Language } from "./language";

const EnglishStudyApp = createStudyApp("en");
const ArabicStudyApp = createStudyApp("ar");
const serverLanguage = (): Language | null => null;
function subscribeLanguage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export default function HomePage() {
  const language = useSyncExternalStore(
    subscribeLanguage,
    preferredLanguage,
    serverLanguage,
  );
  useEffect(() => {
    if (!language) return;
    const selected = language;
    document.documentElement.lang = selected;
    document.documentElement.dir = selected === "ar" ? "rtl" : "ltr";
    document.title =
      selected === "ar"
        ? "مدار | مساحة دراسة الطب"
        : "Medar | Medical study space";
  }, [language]);
  if (!language) return <main className="auth-loading" aria-busy="true" />;
  return language === "ar" ? <ArabicStudyApp /> : <EnglishStudyApp />;
}
