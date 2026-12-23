// Builds public/data/tree.json from data/private. `livingDetails` in data/settings.json sets what is
// published about living people: "hidden" (nothing), "year" (name and birth year) or "full".
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { livingPeople, loadFullData, loadSettings } from './privacy.mjs';

const OUTPUT = new URL('../public/data/', import.meta.url);
const { people, families, places, story, leads, checks } = loadFullData();
const settings = loadSettings();
const byId = new Map(people.map((p) => [p.id, p]));
const familyById = new Map(families.map((f) => [f.id, f]));

const LEVELS = ['hidden', 'year', 'full'];
if (!LEVELS.includes(settings.livingDetails)) throw new Error(`livingDetails must be one of: ${LEVELS.join(', ')}`);
const hidden = settings.livingDetails === 'hidden';
const living = settings.livingDetails === 'full' ? new Set() : livingPeople(people, families, settings);
settings.publicPeople.forEach((id) => living.delete(id));

const parentFamily = new Map(families.flatMap((f) => f.children.map((id) => [id, f.id])));
const ownFamilies = (id) => families.filter((f) => f.partners.includes(id));

// Direct ancestors of the root stay as unnamed cards, so the tree remains connected.
const keep = new Set([settings.rootPerson]);
for (const id of keep) {
  const family = familyById.get(parentFamily.get(id));
  family?.partners.forEach((parent) => keep.add(parent));
}
const hasDeceasedDescendant = (id) =>
  ownFamilies(id).some((f) => f.children.some((child) => !living.has(child) || hasDeceasedDescendant(child)));
const visible = (id) => !hidden || !living.has(id) || keep.has(id) || hasDeceasedDescendant(id);

const yearOnly = (event) => (event?.date ? { date: event.date.slice(0, 4), ...(event.qualifier && { qualifier: event.qualifier }) } : undefined);
const limited = ({ id, given, surname, sex, altNames, birth }) => ({ id, given, surname, sex, altNames, birth: yearOnly(birth) });

const publicPeople = people.filter((p) => visible(p.id)).map((person) => {
  if (living.has(person.id) && !hidden) return limited(person);
  if (living.has(person.id)) return { id: person.id, given: '', surname: '', sex: person.sex, living: true };
  if (settings.livingDetails === 'full') return person;
  const { death, ...rest } = person;
  if (!death) return rest;
  const { cause, ...publicDeath } = death;
  return { ...rest, death: publicDeath };
});

const publicFamilies = families
  .map((family) => {
    const result = {
      id: family.id,
      partners: family.partners.filter(visible),
      children: family.children.filter(visible),
    };
    const withLiving = family.partners.some((id) => living.has(id));
    if (family.marriage && !(withLiving && hidden)) result.marriage = withLiving ? yearOnly(family.marriage) : family.marriage;
    return result;
  })
  .filter((family) => family.partners.length + family.children.length > 1);

const mentionsLiving = (text) => [...text.matchAll(/\[(I\d+)/g)].some(([, id]) => living.has(id) || !byId.has(id));
const FULL_DATE = /\b\d{1,2} (de )?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i;
const isPublic = (item) => !item.private && (!mentionsLiving(item.text) || (!hidden && !FULL_DATE.test(item.text)));

const usedPlaces = new Set(
  publicPeople.flatMap((p) => [p.birth, p.baptism, p.death, p.burial, ...(p.occupations ?? [])].map((e) => e?.mapPlace))
    .concat(publicFamilies.map((f) => f.marriage?.mapPlace)),
);

const tree = {
  scope: 'public',
  hasPrivateData: existsSync(new URL('tree.enc.json', OUTPUT)),
  rootPerson: settings.rootPerson,
  descendantsFrom: settings.descendantsFrom,
  people: publicPeople,
  families: publicFamilies,
  places: places.filter((place) => usedPlaces.has(place.name)),
  story: {
    ...story,
    chapters: story.chapters
      .map((chapter) => ({ ...chapter, blocks: chapter.blocks.filter(isPublic) }))
      .filter((chapter) => chapter.blocks.length),
  },
  leads: leads.filter(isPublic),
  checks: checks.filter((check) => isPublic(check) && (!check.people.some((id) => living.has(id)) || (!hidden && !FULL_DATE.test(check.text)))),
};

mkdirSync(OUTPUT, { recursive: true });
writeFileSync(new URL('tree.json', OUTPUT), JSON.stringify(tree));
console.log(
  `Public tree: ${publicPeople.length} of ${people.length} people, ` +
    `${publicPeople.filter((p) => p.living).length} shown without a name, ${people.length - publicPeople.length} left out.`,
);
