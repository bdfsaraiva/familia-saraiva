// Writes data/private/import.sql: the schema plus every person, family and place, in one transaction.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadFullData } from './privacy.mjs';

const { people, families, places } = loadFullData();
const KNOWN = {
  person: ['id', 'given', 'surname', 'sex', 'altNames', 'marriedName', 'note', 'origin', 'birth', 'baptism', 'death', 'burial', 'occupations', 'sources'],
  event: ['title', 'date', 'qualifier', 'place', 'mapPlace', 'cause'],
  family: ['id', 'partners', 'children', 'marriage'],
  marriage: ['date', 'place', 'mapPlace'],
};

/** Stops when the data has a field that the schema would silently lose. */
const assertKnown = (kind, item) => {
  const extra = Object.keys(item).filter((key) => !KNOWN[kind].includes(key));
  if (extra.length) throw new Error(`Unknown ${kind} fields: ${extra.join(', ')}`);
};
const literal = (value) => {
  if (value === undefined || value === null) return 'null';
  if (Array.isArray(value)) return `array[${value.map(literal).join(', ')}]::text[]`;
  return typeof value === 'string' ? `'${value.replaceAll("'", "''")}'` : String(value);
};
const insert = (table, columns, rows) =>
  `insert into ${table} (${columns.join(', ')}) values\n${rows.map((row) => `  (${row.map(literal).join(', ')})`).join(',\n')};\n`;

const events = [];
for (const person of people) {
  assertKnown('person', person);
  const add = (kind, event, position = 0) => {
    assertKnown('event', event);
    events.push([person.id, kind, event.title, event.date, event.qualifier, event.place, event.mapPlace, event.cause, position]);
  };
  for (const kind of ['birth', 'baptism', 'death', 'burial']) if (person[kind]) add(kind, person[kind]);
  person.occupations?.forEach((occupation, position) => add('occupation', occupation, position));
}
for (const family of families) {
  assertKnown('family', family);
  assertKnown('marriage', family.marriage ?? {});
}

const members = (key) => families.flatMap((family) => family[key].map((id, position) => [family.id, id, position]));
const sql = [
  'begin;\n',
  readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'),
  insert('places', ['name', 'lat', 'lon', 'approximate'], places.map((p) => [p.name, p.lat, p.lon, p.approximate ?? false])),
  insert('people', ['id', 'given', 'surname', 'sex', 'alt_names', 'married_name', 'note', 'origin'],
    people.map((p) => [p.id, p.given, p.surname, p.sex, p.altNames, p.marriedName, p.note, p.origin])),
  insert('person_events', ['person_id', 'kind', 'title', 'date', 'qualifier', 'place', 'map_place', 'cause', 'position'], events),
  insert('person_sources', ['person_id', 'position', 'title', 'url'],
    people.flatMap((p) => (p.sources ?? []).map((source, position) => [p.id, position, source.title, source.url]))),
  insert('families', ['id', 'marriage_date', 'marriage_place', 'marriage_map_place'],
    families.map(({ id, marriage }) => [id, marriage?.date, marriage?.place, marriage?.mapPlace])),
  insert('family_partners', ['family_id', 'person_id', 'position'], members('partners')),
  insert('family_children', ['family_id', 'person_id', 'position'], members('children')),
  'commit;\n',
  `select (select count(*) from people) as people, (select count(*) from families) as families,
  (select count(*) from person_events) as events, (select count(*) from person_sources) as sources,
  (select count(*) from places) as places;\n`,
].join('\n');

writeFileSync(new URL('../data/private/import.sql', import.meta.url), sql);
console.log(`import.sql: ${people.length} people, ${families.length} families, ${events.length} events.`);
