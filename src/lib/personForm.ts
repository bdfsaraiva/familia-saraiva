import type { PersonDetails } from './database';
import { formatDateInput, parseDateInput } from './dateInput';
import type { LifeEvent, Occupation, Person, Sex } from './types';

/** Text of the person form, exactly as typed. */
export interface PersonFields {
  given: string;
  surname: string;
  sex?: Sex;
  altNames: string;
  marriedName: string;
  occupations: string[];
  note: string;
  birthDate: string;
  birthPlace: string;
  baptismDate: string;
  baptismPlace: string;
  deceased: boolean;
  deathDate: string;
  deathPlace: string;
  cause: string;
  burialDate: string;
  burialPlace: string;
}

const DATE_LABELS = { birthDate: 'nascimento', baptismDate: 'batismo', deathDate: 'morte', burialDate: 'sepultura' } as const;

export const wrongDateText = (label: string): string =>
  `A data de ${label} não é válida. Escreve, por exemplo, 5/8/2025, 8/2025, 2025 ou c. 1890.`;

export const isWrongDate = (text: string): boolean => Boolean(text.trim()) && !parseDateInput(text);

export function fieldsFrom(person?: Person): PersonFields {
  return {
    given: person?.given ?? '',
    surname: person?.surname ?? '',
    sex: person?.sex,
    altNames: person?.altNames?.join('; ') ?? '',
    marriedName: person?.marriedName ?? '',
    occupations: person?.occupations?.map((job) => job.title) ?? [''],
    note: person?.note ?? '',
    birthDate: formatDateInput(person?.birth),
    birthPlace: person?.birth?.place ?? '',
    baptismDate: formatDateInput(person?.baptism),
    baptismPlace: person?.baptism?.place ?? '',
    deceased: Boolean(person?.death || person?.burial),
    deathDate: formatDateInput(person?.death),
    deathPlace: person?.death?.place ?? '',
    cause: person?.death?.cause ?? '',
    burialDate: formatDateInput(person?.burial),
    burialPlace: person?.burial?.place ?? '',
  };
}

/** Message about the first date that cannot be read, if any. */
export function findWrongDate(fields: PersonFields): string | undefined {
  const names = Object.keys(DATE_LABELS) as (keyof typeof DATE_LABELS)[];
  const wrong = names.find((name) => (fields.deceased || (name !== 'deathDate' && name !== 'burialDate')) && isWrongDate(fields[name]));
  return wrong && wrongDateText(DATE_LABELS[wrong]);
}

/** Event built from a date and a place, or undefined when both are blank. The map position is kept while the place is the same. */
export function toEvent(date: string, place: string, original?: LifeEvent): LifeEvent | undefined {
  const event: LifeEvent = { ...parseDateInput(date) };
  if (place.trim()) event.place = place.trim();
  if (original?.mapPlace && (original.place ?? '') === place.trim()) event.mapPlace = original.mapPlace;
  return Object.keys(event).length ? event : undefined;
}

/** Details to save. `original` keeps what the form does not show, such as the place and date of an occupation. */
export function toDetails(fields: PersonFields, sex: Sex, original?: Person): PersonDetails {
  const details: PersonDetails = { given: fields.given.trim(), surname: fields.surname.trim(), sex };
  const altNames = fields.altNames.split(';').map((name) => name.trim()).filter(Boolean);
  const occupations = fields.occupations
    .map((title, index): Occupation => ({ ...original?.occupations?.[index], title: title.trim() }))
    .filter((job) => job.title);
  const birth = toEvent(fields.birthDate, fields.birthPlace, original?.birth);
  const baptism = toEvent(fields.baptismDate, fields.baptismPlace, original?.baptism);
  const burial = fields.deceased ? toEvent(fields.burialDate, fields.burialPlace, original?.burial) : undefined;
  if (altNames.length) details.altNames = altNames;
  if (fields.marriedName.trim()) details.marriedName = fields.marriedName.trim();
  if (fields.note.trim()) details.note = fields.note.trim();
  if (occupations.length) details.occupations = occupations;
  if (birth) details.birth = birth;
  if (baptism) details.baptism = baptism;
  if (fields.deceased) {
    details.death = { ...toEvent(fields.deathDate, fields.deathPlace, original?.death), ...(fields.cause.trim() && { cause: fields.cause.trim() }) };
  }
  if (burial) details.burial = burial;
  return details;
}
