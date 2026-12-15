import { currentLang } from '@hdp/shared';
import { catalogEntryOf } from './catalog.data.js';

type Named = { commonNames: string[]; commonNamesEn?: string[] | null; scientificName: string };

/**
 * Nombre común de una especie en el idioma actual, o null si no lo sabemos.
 * En inglés: los nombres ingleses guardados, o los del catálogo (nunca el español).
 */
export function commonNameOf(s: Named): string | null {
  if (currentLang() === 'en') {
    return s.commonNamesEn?.[0] ?? catalogEntryOf(s.scientificName)?.commonNameEn ?? null;
  }
  return s.commonNames[0] ?? catalogEntryOf(s.scientificName)?.commonName ?? null;
}

/** Nombre para mostrar: el común en el idioma actual o, si no hay, el científico. */
export function speciesName(s: Named): string {
  return commonNameOf(s) ?? s.scientificName;
}

/** Nombre de una planta del jardín: su mote, o el de su especie. */
export function plantDisplayName(p: { nickname: string | null; species: Named }): string {
  return p.nickname ?? speciesName(p.species);
}
