import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import es from './es.json';

import type { Language } from './languages';

export { SUPPORTED_LANGUAGES, isLanguage, type Language } from './languages';

export function detectLanguage(): Language {
  return getLocales()[0]?.languageCode === 'es' ? 'es' : 'en';
}

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  initAsync: false,
  lng: detectLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Cambia el idioma de toda la app (no lo persiste: ver `persistLanguage` en `@/store/persistence`). */
export function setLanguage(language: Language): Promise<unknown> {
  return i18n.changeLanguage(language);
}

/** Idioma activo, normalizado a uno soportado. */
export function currentLanguage(): Language {
  return i18n.language?.startsWith('es') ? 'es' : 'en';
}

export default i18n;
