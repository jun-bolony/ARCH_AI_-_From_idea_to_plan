import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { translations } from '../translations';
import type { Language } from '../translations';

export type TranslationParams = Record<string, string | number>;
export type TranslateFunction = (
  key: string,
  params?: TranslationParams,
) => string;

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: TranslateFunction;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined,
);

const LANGUAGE_STORAGE_KEY = 'ai-project-architect-language';

function isLanguage(value: string | null): value is Language {
  return value !== null && Object.prototype.hasOwnProperty.call(translations, value);
}

function getStoredLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(stored) ? stored : 'en';
  } catch {
    return 'en';
  }
}

function getNestedTranslation(obj: unknown, path: string): string | undefined {
  let current: unknown = obj;

  for (const part of path.split('.')) {
    if (
      current === null ||
      typeof current !== 'object' ||
      !(part in current)
    ) {
      return undefined;
    }

    current = (current as Record<string, unknown>)[part];
  }

  return typeof current === 'string' ? current : undefined;
}

export function LanguageProvider({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  const [language, setLanguage] = useState<Language>(getStoredLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The selected language remains active for the current app session.
    }
  }, [language]);

  const t = useCallback<TranslateFunction>(
    (key, params) => {
      let text = getNestedTranslation(translations[language], key);
      if (text === undefined) {
        text = getNestedTranslation(translations.en, key);
      }
      if (text === undefined) {
        return key;
      }

      if (!params) {
        return text;
      }

      return Object.entries(params).reduce(
        (result, [param, value]) =>
          result.replaceAll(`{${param}}`, String(value)),
        text,
      );
    },
    [language],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
