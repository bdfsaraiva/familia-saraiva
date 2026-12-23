import type { Family, Person, TreeData } from './types';
import { yearOf } from './format';

const unique = <T,>(items: T[]): T[] => [...new Set(items)];

const birthYear = (person: Person): number => Number(yearOf(person.birth) ?? 9999);

/**
 * Orders children by birth, with unknown years last. A list whose known years already
 * increase keeps its order, because it tells the position of the children without a date.
 */
function inBirthOrder(people: Person[]): Person[] {
  const years = people.filter((person) => person.birth?.date).map(birthYear);
  const ordered = years.length > 0 && years.every((year, index) => !index || years[index - 1] <= year);
  return ordered ? people : [...people].sort((a, b) => birthYear(a) - birthYear(b));
}

/** Read-only index over the people and families, with the lookups used by every view. */
export class FamilyTree {
  readonly data: TreeData;
  readonly root: Person;
  /** Ancestors of the root, each with the path of ids that leads to them. */
  readonly rootAncestors: Map<string, string[]>;
  private readonly peopleById: Map<string, Person>;
  private readonly birthFamily = new Map<string, Family>();
  private readonly ownFamilies = new Map<string, Family[]>();

  constructor(data: TreeData) {
    this.data = data;
    this.peopleById = new Map(data.people.map((person) => [person.id, person]));
    for (const family of data.families) {
      family.children.forEach((id) => this.birthFamily.set(id, family));
      family.partners.forEach((id) => this.ownFamilies.set(id, [...(this.ownFamilies.get(id) ?? []), family]));
    }
    this.root = this.person(data.rootPerson);
    this.rootAncestors = this.ancestors(data.rootPerson);
  }

  has(id: string): boolean {
    return this.peopleById.has(id);
  }

  person(id: string): Person {
    const person = this.peopleById.get(id);
    if (!person) throw new Error(`Unknown person: ${id}`);
    return person;
  }

  private resolve(ids: string[]): Person[] {
    return unique(ids).map((id) => this.person(id));
  }

  /** Father first, then mother. */
  parents(person: Person): Person[] {
    const family = this.birthFamily.get(person.id);
    return family ? this.resolve(family.partners).sort((a, b) => Number(a.sex === 'F') - Number(b.sex === 'F')) : [];
  }

  families(person: Person): Family[] {
    return this.ownFamilies.get(person.id) ?? [];
  }

  children(person: Person): Person[] {
    return inBirthOrder(this.resolve(this.families(person).flatMap((family) => family.children)));
  }

  partners(person: Person): Person[] {
    return this.resolve(this.families(person).flatMap((family) => family.partners)).filter((p) => p !== person);
  }

  /** The person together with their siblings, in order of birth. */
  siblingGroup(person: Person): Person[] {
    const siblings = this.birthFamily.get(person.id)?.children ?? [];
    return inBirthOrder(this.resolve(siblings.length ? siblings : [person.id]));
  }

  isAncestorOfRoot(person: Person): boolean {
    return this.rootAncestors.has(person.id);
  }

  /** Every ancestor of a person, the person included, with the shortest path to each one. */
  ancestors(id: string): Map<string, string[]> {
    const paths = new Map([[id, [id]]]);
    for (const current of paths.keys()) {
      for (const parent of this.parents(this.person(current))) {
        if (!paths.has(parent.id)) paths.set(parent.id, [...paths.get(current)!, parent.id]);
      }
    }
    return paths;
  }
}
