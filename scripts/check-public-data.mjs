// Fails when the public file or the documents say more about living people than `livingDetails` allows.
import { readdirSync, readFileSync } from 'node:fs';
import { livingPeople, loadFullData, loadSettings, readJson } from './privacy.mjs';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const { people, families } = loadFullData();
const settings = loadSettings();
const living = settings.livingDetails === 'full' ? new Set() : livingPeople(people, families, settings);
settings.publicPeople.forEach((id) => living.delete(id));

const tree = readJson(new URL('../public/data/tree.json', import.meta.url));
const docs = new URL('../docs/', import.meta.url);
const documents = readdirSync(docs).filter((name) => name.endsWith('.md')).map((name) => readFileSync(new URL(name, docs), 'utf8'));
const publicText = [JSON.stringify(tree), ...documents].join('\n');
// Homonyms of deceased relatives, including name variants, are legitimate matches.
const deceasedNames = new Set(
  people.filter((p) => !living.has(p.id)).flatMap((p) => [`${p.given} ${p.surname}`.trim(), ...(p.altNames ?? [])]),
);
const deceasedDates = new Set(people.filter((p) => !living.has(p.id)).flatMap((p) => [p.birth?.date, p.baptism?.date, p.death?.date]));
const problems = [];

for (const person of people.filter((p) => living.has(p.id))) {
  const name = `${person.given} ${person.surname}`.trim();
  if (settings.livingDetails === 'hidden' && person.given && person.surname && !deceasedNames.has(name) && publicText.includes(name)) problems.push(`${person.id}: name`);
  const date = person.birth?.date;
  if (date?.length === 10 && !deceasedDates.has(date)) {
    const [year, month, day] = date.split('-').map(Number);
    if (publicText.includes(date) || publicText.includes(`${day} de ${MONTHS[month - 1]} de ${year}`)) problems.push(`${person.id}: birth date`);
  }
}
for (const person of tree.people.filter((p) => p.living)) {
  if (person.given || person.surname || person.birth || person.note) problems.push(`${person.id}: details`);
}
if (problems.length) {
  console.error(`Private data found in the public files:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Public files are clean. Checked ${living.size} people who may be living.`);
