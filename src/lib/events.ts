import { agree, fullName, yearOf } from './format';
import type { FamilyTree } from './tree';
import type { LifeEvent, Person } from './types';

export interface TimelineEntry {
  event: LifeEvent;
  text: string;
}

const at = (event?: LifeEvent): string => (event?.place ? `, ${event.place}` : '');

function ageAt(person: Person, event?: LifeEvent): string {
  const birth = person.birth?.date;
  const date = event?.date;
  if (!birth || !date || event?.qualifier || person.birth?.qualifier || birth.length < 10 || date.length < 10) return '';
  const age = Number(yearOf(event)) - Number(yearOf(person.birth)) - (date.slice(5) < birth.slice(5) ? 1 : 0);
  return age >= 0 ? ` (${age} anos)` : '';
}

/** Dated and undated events of one person, in chronological order. */
export function lifeEvents(tree: FamilyTree, person: Person): TimelineEntry[] {
  const entries: (TimelineEntry & { order: string })[] = [];
  const add = (event: LifeEvent | undefined, text: string, fallback = '5') => {
    if (event) entries.push({ event, text, order: event.date ?? fallback });
  };
  add(person.birth, `Nascimento${at(person.birth)}`, '0');
  add(person.baptism, `Batismo${at(person.baptism)}`, '1');
  person.occupations?.forEach((job) => add(job, `Ofício: ${job.title}${at(job)}`));
  for (const family of tree.families(person)) {
    const partner = family.partners.find((id) => id !== person.id);
    if (family.marriage?.date && partner) {
      add(family.marriage, `Casamento com ${fullName(tree.person(partner))}${at(family.marriage)}`);
    }
    for (const child of family.children.map((id) => tree.person(id))) {
      if (child.birth?.date) add(child.birth, `Nasce ${agree(child, 'o filho', 'a filha')} ${child.given}${ageAt(person, child.birth)}`);
    }
  }
  const cause = person.death?.cause ? `. Causa: ${person.death.cause}` : '';
  add(person.death, `Morte${at(person.death)}${ageAt(person, person.death)}${cause}`, '9998');
  add(person.burial, `Sepultura${at(person.burial)}`, '9999');
  return entries.sort((a, b) => a.order.localeCompare(b.order));
}

export interface PlaceEntry extends TimelineEntry {
  person: Person;
}

/** Events that have a position on the map, grouped by place. */
export function eventsByPlace(tree: FamilyTree): Map<string, PlaceEntry[]> {
  const places = new Map<string, PlaceEntry[]>();
  const add = (person: Person, event: LifeEvent | undefined, text: string) => {
    if (event?.mapPlace) places.set(event.mapPlace, [...(places.get(event.mapPlace) ?? []), { person, event, text }]);
  };
  for (const person of tree.data.people) {
    add(person, person.birth, 'Nasceu');
    add(person, person.baptism, agree(person, 'Batizado', 'Batizada'));
    add(person, person.death, 'Morreu');
    add(person, person.burial, agree(person, 'Sepultado', 'Sepultada'));
    person.occupations?.forEach((job) => add(person, job, job.title));
  }
  for (const family of tree.data.families) {
    if (family.partners.length < 2) continue;
    const [first, second] = family.partners.map((id) => tree.person(id));
    add(first, family.marriage, `Casou com ${fullName(second)}`);
  }
  for (const entries of places.values()) {
    entries.sort((a, b) => (a.event.date ?? '9').localeCompare(b.event.date ?? '9'));
  }
  return places;
}

/** What is still missing about a direct ancestor. */
export function missingFacts(tree: FamilyTree, person: Person): string[] {
  if (person.living) return [];
  const facts: string[] = [];
  const parents = tree.parents(person);
  if (!parents.length) facts.push('Faltam os pais.');
  else if (parents.length === 1) facts.push(`Falta ${parents[0].sex === 'F' ? 'o pai' : 'a mãe'}.`);
  if (!person.birth?.date) facts.push('Falta a data de nascimento.');
  if (!person.birth?.place || person.birth.place === 'Portugal') facts.push('Falta a freguesia onde nasceu.');
  if (person.death && !person.death.date) facts.push('Falta a data da morte.');
  return facts;
}
