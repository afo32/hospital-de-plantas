import { currentLang, tr } from '@hdp/shared';
/** Fechas "de calendario" (YYYY-MM-DD) para mostrar en la app. */

const DAY_MS = 86_400_000;
const toUtc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
};

const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Nombres de los meses en el idioma de la app. */
export const months = () => (currentLang() === 'en' ? MONTHS_EN : MONTHS_ES);
/** Días de la semana, lunes primero. */
export const weekdaysShort = () =>
  currentLang() === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

export function diffDays(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

export function addDays(day: string, n: number): string {
  return new Date(toUtc(day) + n * DAY_MS).toISOString().slice(0, 10);
}

/** "sáb 21 nov" */
export function shortDate(day: string): string {
  const d = new Date(toUtc(day));
  const wd = weekdaysShort()[(d.getUTCDay() + 6) % 7];
  const mon = months()[d.getUTCMonth()]!.slice(0, 3);
  return currentLang() === 'en' ? `${wd} ${d.getUTCDate()} ${mon}` : `${wd} ${d.getUTCDate()} ${mon}`;
}

/** "hoy", "mañana", "en 3 días", "ayer", "hace 2 días" */
export function relativeDay(day: string, today: string): string {
  const n = diffDays(today, day);
  if (n === 0) return tr('hoy', 'today');
  if (n === 1) return tr('mañana', 'tomorrow');
  if (n === -1) return tr('ayer', 'yesterday');
  return n > 0 ? tr(`en ${n} días`, `in ${n} days`) : tr(`hace ${-n} días`, `${-n} days ago`);
}

/** Texto corto para el próximo riego de una planta. */
export function waterLabel(waterInDays: number): string {
  if (waterInDays < 0) return waterInDays === -1 ? tr('Atrasada 1 día', '1 day overdue') : tr(`Atrasada ${-waterInDays} días`, `${-waterInDays} days overdue`);
  if (waterInDays === 0) return tr('Regar hoy', 'Water today');
  if (waterInDays === 1) return tr('Regar mañana', 'Water tomorrow');
  return tr(`Regar en ${waterInDays} días`, `Water in ${waterInDays} days`);
}

export function monthGrid(year: number, month: number): (string | null)[] {
  // Lunes primero. month: 1–12
  const first = Date.UTC(year, month - 1, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(Date.UTC(year, month - 1, d)).toISOString().slice(0, 10));
  while (cells.length % 7) cells.push(null);
  return cells;
}

const MONTHS_SHORT_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** "15 nov 2026 · 23:10" a partir de una fecha ISO, en la hora del móvil. */
export function dateTimeLabel(iso: string): string {
  const d = new Date(iso);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${d.getDate()} ${currentLang() === 'en' ? MONTHS_EN[d.getMonth()]!.slice(0, 3) : MONTHS_SHORT_ES[d.getMonth()]} ${d.getFullYear()} · ${time}`;
}


/** [3, 4, 5] → "marzo, abril y mayo" / "March, April and May" */
export function monthsText(list: number[]): string {
  const names = list.map((m) => months()[m - 1]!);
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} ${tr('y', 'and')} ${names.at(-1)}`;
}
