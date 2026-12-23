import type { LifeEvent, Person } from './types';

const MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

export const fullName = (person: Person): string =>
  person.living ? 'Pessoa viva' : `${person.given} ${person.surname}`.trim() || 'Nome por descobrir';

export const yearOf = (event?: LifeEvent): string | undefined => event?.date?.slice(0, 4);

const qualify = (event: LifeEvent | undefined, text: string): string =>
  event?.qualifier ? `${event.qualifier} ${text}` : text;

export function formatDate(event?: LifeEvent): string {
  if (!event?.date) return '';
  const [year, month, day] = event.date.split('-');
  const parts = [day && String(Number(day)), month && MONTHS[Number(month) - 1], year].filter(Boolean);
  return qualify(event, parts.join(' '));
}

/** Short life span, such as "1903–1958", "n. 1840" or "m. antes de 1892". */
export function lifeSpan(person: Person): string {
  const birth = yearOf(person.birth);
  const death = yearOf(person.death);
  const from = birth && qualify(person.birth, birth);
  const to = death && qualify(person.death, death);
  if (from && to) return `${from}–${to}`;
  if (from) return person.death ? `${from}–?` : `n. ${from}`;
  return to ? `m. ${to}` : '';
}

/** Picks the masculine or feminine form that agrees with the person. */
export const agree = (person: Person, masculine: string, feminine: string): string =>
  person.sex === 'F' ? feminine : masculine;

export const truncate = (text: string, length: number): string =>
  text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;

/** Splits a name into at most two lines of roughly `width` characters. */
export function wrapName(name: string, width: number): string[] {
  const lines = [''];
  for (const word of name.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length > width) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.length > 2 ? [lines[0], truncate(lines.slice(1).join(' '), width)] : lines;
}

export const plural = (count: number, singular: string, many: string): string =>
  `${count} ${count === 1 ? singular : many}`;

const PARTICLES = /^(da|de|do|dos|das)$/;

export const lastName = (person: Person): string =>
  person.surname.split(' ').filter((word) => !PARTICLES.test(word)).pop() || 'Sem apelido';

export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
