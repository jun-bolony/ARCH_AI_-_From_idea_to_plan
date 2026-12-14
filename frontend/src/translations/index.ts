import en from './en.json';
import de from './de.json';
import zhCN from './zh-CN.json';
import es from './es.json';
import fr from './fr.json';
import ru from './ru.json';

// Keep every locale structurally aligned with the English source file.
const deTranslations: typeof en = de;
const zhCNTranslations: typeof en = zhCN;
const esTranslations: typeof en = es;
const frTranslations: typeof en = fr;
const ruTranslations: typeof en = ru;

export const translations = {
  en,
  de: deTranslations,
  'zh-CN': zhCNTranslations,
  es: esTranslations,
  fr: frTranslations,
  ru: ruTranslations,
} as const;

export type Language = keyof typeof translations;
export type TranslationKey = keyof typeof en;
