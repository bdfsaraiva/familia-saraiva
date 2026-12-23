// Builds public/data/tree.json from data/private, leaving out everything about living people.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { livingPeople, loadFullData, loadSettings } from './privacy.mjs';

const OUTPUT = new URL('../public/data/', import.meta.url);
const { people, families, places, story, leads, checks } = loadFullData();
const settings = loadSettings();
const byId = new Map(people.map((p) => [p.id, p]));
const familyById = new Map(families.map((f) => [f.id, f]));

const living = livingPeople(people, families, settings);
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
const visible = (id) => !living.has(id) || keep.has(id) || hasDeceasedDescendant(id);

const publicPeople = people.filter((p) => visible(p.id)).map((person) => {
  if (living.has(person.id)) return { id: person.id, given: '', surname: '', sex: person.sex, living: true };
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
    if (family.marriage && !family.partners.some((id) => living.has(id))) result.marriage = family.marriage;
    return result;
  })
  .filter((family) => family.partners.length + family.children.length > 1);

const mentionsLiving = (text) => [...text.matchAll(/\[(I\d+)/g)].some(([, id]) => living.has(id) || !byId.has(id));
const isPublic = (item) => !item.private && !mentionsLiving(item.text);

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
  checks: checks.filter((check) => isPublic(check) && !check.people.some((id) => living.has(id))),
};

mkdirSync(OUTPUT, { recursive: true });
writeFileSync(new URL('tree.json', OUTPUT), JSON.stringify(tree));
console.log(
  `Public tree: ${publicPeople.length} of ${people.length} people, ` +
    `${publicPeople.filter((p) => p.living).length} shown without a name, ${people.length - publicPeople.length} left out.`,
);
