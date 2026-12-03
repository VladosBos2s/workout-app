import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import plTranslations from "./locales/pl.json";
import enTranslations from "./locales/en.json";
import ruTranslations from "./locales/ru.json";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      pl: { translation: plTranslations },
      en: { translation: enTranslations },
      ru: { translation: ruTranslations },
    },
    supportedLngs: ["pl", "en", "ru"],
    fallbackLng: "en",
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
