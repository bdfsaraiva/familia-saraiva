// Shared rules that decide which people are treated as living.
import { readFileSync } from 'node:fs';

const PRIVATE_DIR = new URL('../data/private/', import.meta.url);

export const readJson = (url) => JSON.parse(readFileSync(url, 'utf8'));

export function loadFullData() {
  const read = (name) => readJson(new URL(`${name}.json`, PRIVATE_DIR));
  return {
    people: read('people'),
    families: read('families'),
    places: read('places'),
    story: read('story'),
    leads: read('leads'),
    checks: read('checks'),
  };
}

export const loadSettings = () => readJson(new URL('../data/settings.json', import.meta.url));

const yearOf = (event) => (event?.date ? Number(event.date.slice(0, 4)) : undefined);

/**
 * Latest plausible birth year of each person. Missing dates are inferred from
 * children, marriages, partners, parents and siblings, always erring on the late side.
 */
export function latestBirthYears(people, families) {
  const latest = new Map(
    people.map((p) => [p.id, Math.min(yearOf(p.birth) ?? Infinity, yearOf(p.baptism) ?? Infinity)]),
  );
  let changed = true;
  const lower = (id, year) => {
    if (year < latest.get(id)) {
      latest.set(id, year);
      changed = true;
    }
  };
  while (changed) {
    changed = false;
    for (const family of families) {
      const oldestChild = Math.min(...family.children.map((id) => latest.get(id)));
      const oldestPartner = Math.min(...family.partners.map((id) => latest.get(id)));
      const marriage = yearOf(family.marriage) ?? Infinity;
      for (const id of family.partners) lower(id, Math.min(oldestChild - 14, marriage - 14, oldestPartner + 40));
      for (const id of family.children) lower(id, Math.min(oldestChild + 30, oldestPartner + 60));
    }
  }
  return latest;
}

/** People with no recorded death who could still be alive. */
export function livingPeople(people, families, settings) {
  const cutoff = new Date().getFullYear() - settings.livingAgeLimit;
  const latest = latestBirthYears(people, families);
  return new Set(people.filter((p) => !p.death && latest.get(p.id) >= cutoff).map((p) => p.id));
}
