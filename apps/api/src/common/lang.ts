import { AsyncLocalStorage } from 'node:async_hooks';
import { type Lang, setLangGetter, toLang } from '@hdp/shared';
import type { NextFunction, Request, Response } from 'express';

/**
 * Idioma de cada petición: la app manda la cabecera X-Lang (es | en).
 * Sin cabecera se mira Accept-Language y, si no, español.
 * Los textos se eligen con tr('español', 'english') de @hdp/shared.
 */
const storage = new AsyncLocalStorage<{ lang: Lang }>();

setLangGetter(() => storage.getStore()?.lang ?? 'es');

/** Middleware de Express: guarda el idioma de la petición para todo lo que se ejecute dentro. */
export function langMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('x-lang') ?? req.query.lang?.toString() ?? req.header('accept-language') ?? '';
  storage.run({ lang: toLang(header) }, next);
}

/** Ejecuta algo en un idioma concreto (p. ej. un aviso push en el idioma de quien lo recibe). */
export function withLang<T>(lang: string | null | undefined, fn: () => T): T {
  return storage.run({ lang: toLang(lang) }, fn);
}

export { currentLang, tr } from '@hdp/shared';
