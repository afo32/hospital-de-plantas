import { setLangGetter, toLang, type Lang } from '@hdp/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearCachedData } from './offline';

/**
 * Idioma de la app (español o inglés).
 * - Por defecto, el del móvil (español si el móvil está en español; si no, inglés).
 * - Si la persona lo cambia, se guarda aquí y en su cuenta (y se usa en todos sus móviles).
 */
const LANG_KEY = 'hdp.lang';

function deviceLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('es') ? 'es' : 'en';
  } catch {
    return 'es';
  }
}

let appLang: Lang = deviceLang();
// Todo lo que usa tr()/loc() (pantallas, fechas, avisos, errores) lee el idioma de aquí.
setLangGetter(() => appLang);

/** Idioma actual fuera de React (cabecera X-Lang del API, avisos…). */
export const getAppLang = () => appLang;

type LangContextValue = {
  lang: Lang;
  /** Cambia el idioma y vuelve a pintar toda la app. */
  setLang: (lang: Lang) => Promise<void>;
};

const LangContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(appLang);
  const [ready, setReady] = useState(false);

  // Si la persona ya eligió idioma en este móvil, lo usamos desde el arranque.
  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((saved) => {
        if (saved) {
          appLang = toLang(saved);
          setLangState(appLang);
        }
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const setLang = useCallback(async (next: Lang) => {
    if (next === appLang) return;
    appLang = next;
    await AsyncStorage.setItem(LANG_KEY, next).catch(() => undefined);
    // Lo guardado sin conexión venía en el otro idioma: se vuelve a pedir.
    await clearCachedData().catch(() => undefined);
    setLangState(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  if (!ready) return null;
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLanguage(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}
