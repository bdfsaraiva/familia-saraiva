import { fullName, normalize } from './format';
import type { FamilyTree } from './tree';
import type { Person } from './types';

/** Finds named people by any combination of name, surname, year or place. Without words, returns the direct line. */
export function searchPeople(tree: FamilyTree, query: string, limit: number): Person[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (person: Person): boolean => {
    if (!words.length) return tree.isAncestorOfRoot(person);
    const text = normalize(
      [fullName(person), person.marriedName, ...(person.altNames ?? []), person.birth?.date, person.death?.date, person.birth?.place, person.death?.place].join(' '),
    );
    return words.every((word) => text.includes(word));
  };
  return tree.data.people.filter((person) => person.given && matches(person)).slice(0, limit);
}
