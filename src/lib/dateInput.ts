import type { LifeEvent } from './types';

const PATTERN = /^(?:(c\.?|antes de|depois de|até)\s*)?(?:(?:(\d{1,2})[/.-])?(\d{1,2})[/.-])?(\d{4})$/i;

/**
 * Reads a date typed as day/month/year, month/year or year, with an optional "c.", "antes de", "depois de" or "até".
 * Returns undefined when the text is not a real date.
 */
export function parseDateInput(text: string): Pick<LifeEvent, 'date' | 'qualifier'> | undefined {
  const match = PATTERN.exec(text.trim());
  if (!match) return undefined;
  const [, prefix, day, month, year] = match;
  if (month) {
    const last = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
    if (Number(month) < 1 || Number(month) > 12) return undefined;
    if (day && (Number(day) < 1 || Number(day) > last)) return undefined;
  }
  const date = [year, month?.padStart(2, '0'), day?.padStart(2, '0')].filter(Boolean).join('-');
  if (!prefix) return { date };
  return { date, qualifier: /^c/i.test(prefix) ? 'c.' : prefix.toLowerCase() };
}

/** The inverse of parseDateInput, used to fill a form with an existing date. */
export function formatDateInput(event?: LifeEvent): string {
  if (!event?.date) return '';
  const date = event.date.split('-').reverse().map((part) => String(Number(part))).join('/');
  return event.qualifier ? `${event.qualifier} ${date}` : date;
}
