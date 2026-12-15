import { z } from 'zod';

/**
 * Idiomas de la app.
 * El idioma "actual" lo decide quien usa este paquete:
 *  - la app: el que ha elegido la persona (o el del móvil);
 *  - el API: el de cada petición (cabecera X-Lang) o el de la persona a quien se avisa.
 */
export type Lang = 'es' | 'en';
export const LANGS = ['es', 'en'] as const;
export const DEFAULT_LANG: Lang = 'es';

export const LANGUAGE_OPTIONS = [
  { value: 'es', label: 'Español', short: 'ES' },
  { value: 'en', label: 'English', short: 'EN' },
] as const;

let getter: () => Lang = () => DEFAULT_LANG;

/** La app o el API dicen cómo saber el idioma actual. */
export function setLangGetter(fn: () => Lang): void {
  getter = fn;
}

export function currentLang(): Lang {
  try {
    return getter() === 'en' ? 'en' : 'es';
  } catch {
    return DEFAULT_LANG;
  }
}

/** "es-ES", "en_US", "EN"… → 'es' | 'en' (por defecto español). */
export function toLang(value: string | null | undefined): Lang {
  return value?.trim().toLowerCase().startsWith('en') ? 'en' : 'es';
}

/** El texto en el idioma actual. */
export function tr(es: string, en: string): string {
  return currentLang() === 'en' ? en : es;
}

/** Mensaje de validación de Zod en los dos idiomas: z.string().min(1, m('Falta', 'Missing')). */
export function m(es: string, en: string): { error: () => string } {
  return { error: () => tr(es, en) };
}

/** Elemento de catálogo con su traducción al inglés. */
type Localizable = { label: string; en?: string; hint?: string; hintEn?: string };

/** Etiqueta en el idioma actual. */
export function loc(item: Localizable): string {
  return currentLang() === 'en' ? (item.en ?? item.label) : item.label;
}

/** Pista (hint) en el idioma actual. */
export function locHint(item: Localizable): string | undefined {
  return currentLang() === 'en' ? (item.hintEn ?? item.hint) : item.hint;
}

/** Un catálogo con `label` y `hint` ya en el idioma actual (misma forma que el original). */
export function localized<T extends Localizable>(list: readonly T[]): T[] {
  if (currentLang() === 'es') return [...list];
  return list.map((item) => ({ ...item, label: loc(item), hint: locHint(item) }));
}

// Mensajes de validación de Zod en el idioma actual.
const zodEs = z.locales.es();
const zodEn = z.locales.en();
z.config({ localeError: (issue) => (currentLang() === 'en' ? zodEn : zodEs).localeError(issue) });
