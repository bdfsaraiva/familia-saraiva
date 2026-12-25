import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDateInput } from '../src/lib/dateInput';
import { pageUrl, toDocument } from '../src/lib/documents';
import { formatDate, lifeSpan } from '../src/lib/format';
import { bloodRelation } from '../src/lib/kinship';
import { layoutCards } from '../src/lib/layout/cards';
import { layoutCloseFamily } from '../src/lib/layout/closeFamily';
import { layoutFan } from '../src/lib/layout/fan';
import { fieldsFrom, findWrongDate, toDetails } from '../src/lib/personForm';
import { FamilyTree } from '../src/lib/tree';
import type { Person, TreeData } from '../src/lib/types';

const person = (id: string, sex: 'M' | 'F' = 'M'): Person => ({ id, given: id, surname: 'Teste', sex });

/** Root whose parents are first cousins, so both lines meet in the same great-grandparents. */
const sample: TreeData = {
  scope: 'family',
  hasPrivateData: false,
  rootPerson: 'root',
  descendantsFrom: 'ancestor',
  people: [
    person('root'), person('sister', 'F'), person('daughter', 'F'), person('father'), person('mother', 'F'), person('uncle'),
    person('grandfather'), person('grandmother', 'F'), person('ancestor'), person('ancestress', 'F'),
  ],
  families: [
    { id: 'F1', partners: ['ancestor', 'ancestress'], children: ['grandfather', 'grandmother'] },
    { id: 'F2', partners: ['grandfather'], children: ['father', 'uncle'] },
    { id: 'F3', partners: ['grandmother'], children: ['mother'] },
    { id: 'F4', partners: ['father', 'mother'], children: ['root', 'sister'] },
    { id: 'F5', partners: ['root'], children: ['daughter'] },
  ],
  places: [],
  story: { title: '', intro: '', chapters: [] },
  leads: [],
  checks: [],
};
const tree = new FamilyTree(sample);
const published = new FamilyTree(JSON.parse(readFileSync('public/data/tree.json', 'utf8')) as TreeData);

describe('format', () => {
  it('writes partial and qualified dates', () => {
    expect(formatDate({ date: '1903-03-23' })).toBe('23 mar. 1903');
    expect(formatDate({ date: '1927-11', qualifier: 'antes de' })).toBe('antes de nov. 1927');
    expect(lifeSpan({ ...person('x'), birth: { date: '1914' }, death: {} })).toBe('1914–?');
  });
});

describe('date input', () => {
  it('reads full, partial and qualified dates', () => {
    expect(parseDateInput('5/8/2025')).toEqual({ date: '2025-08-05' });
    expect(parseDateInput(' 11-1927 ')).toEqual({ date: '1927-11' });
    expect(parseDateInput('c. 1890')).toEqual({ date: '1890', qualifier: 'c.' });
    expect(parseDateInput('antes de 9/1911')).toEqual({ date: '1911-09', qualifier: 'antes de' });
  });

  it.each(['31/2/2020', '13/2020', '20', 'ontem', '2020-02-01'])('rejects %s', (text) => {
    expect(parseDateInput(text)).toBeUndefined();
  });
});

describe('siblings', () => {
  it('keeps the listed order when only some births are known', () => {
    const born = (id: string, date?: string): Person => ({ ...person(id), ...(date && { birth: { date } }) });
    const order = (people: Person[]) => {
      const family = { id: 'F1', partners: [], children: people.map((p) => p.id) };
      const small = new FamilyTree({ ...sample, rootPerson: people[0].id, people, families: [family] });
      return small.siblingGroup(people[0]).map((p) => p.id);
    };
    expect(order([born('first'), born('second'), born('third', '1968')])).toEqual(['first', 'second', 'third']);
    expect(order([born('young', '1950'), born('unknown'), born('old', '1940')])).toEqual(['old', 'young', 'unknown']);
  });
});

describe('person form', () => {
  it('changes nothing when a person is saved without edits', () => {
    for (const original of published.data.people) {
      const { id: _id, origin: _origin, sources: _sources, added: _added, living: _living, ...details } = original;
      expect(toDetails(fieldsFrom(original), original.sex, original)).toEqual(details);
      expect(findWrongDate(fieldsFrom(original))).toBeUndefined();
    }
  });

  it('forgets the map position when the place changes', () => {
    const original: Person = { ...person('x'), birth: { date: '1914', place: 'Freches', mapPlace: 'Freches, Trancoso' } };
    expect(toDetails({ ...fieldsFrom(original), birthPlace: 'Lisboa' }, 'M', original).birth).toEqual({ date: '1914', place: 'Lisboa' });
  });
});

describe('kinship', () => {
  it.each([
    ['root', ''], ['daughter', 'filha'], ['sister', 'irmã'], ['mother', 'mãe'], ['uncle', 'tio'], ['ancestress', 'bisavó'],
  ])('names the relation of %s', (id, expected) => {
    expect(bloodRelation(tree, tree.person(id))).toBe(expected);
  });
});

describe.each([['sample', tree], ['published', published]])('layouts of the %s tree', (_, source) => {
  it('draws shared ancestors only once', () => {
    const ids = layoutCards(source, source.root, 'ancestors').cards.map((card) => card.person.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cells = layoutFan(source, source.root, 'ancestors').cells.filter((cell) => !cell.unknown).map((cell) => cell.person.id);
    expect(new Set(cells).size).toBe(cells.length);
    expect(cells.length).toBe(source.rootAncestors.size - 1);
  });
});

describe('close family', () => {
  it('contains only children, siblings and parents', () => {
    const { nodes, headings } = layoutCloseFamily(tree, tree.root);
    expect(nodes.map((node) => node.person.id).sort()).toEqual(['daughter', 'father', 'mother', 'root', 'sister']);
    expect(headings.map((heading) => heading.text)).toEqual(['Filhos', 'Irmãos', 'Pais']);
  });

  it('marks the child or sibling through whom the root descends', () => {
    const marked = (id: string) => layoutCloseFamily(tree, tree.person(id)).nodes.filter((node) => node.direct).map((node) => node.person.id);
    expect(marked('grandfather')).toEqual(['father', 'grandmother']);
    expect(marked('uncle')).toEqual(['father']);
    expect(marked('root')).toEqual([]);
  });
});

describe('published data', () => {
  it('holds no details about people marked as living', () => {
    expect(published.data.scope).toBe('public');
    for (const entry of published.data.people.filter((p) => p.living)) {
      expect(Object.keys(entry).sort()).toEqual(['given', 'id', 'living', 'sex', 'surname']);
      expect(entry.given + entry.surname).toBe('');
    }
  });
});

describe('documents', () => {
  const url = 'https://digitarq.arquivos.pt/fileViewer/abc?isRepresentation=false&selectedFile=20&fileType=IMAGE';

  it('puts the pages around the record in reading order', () => {
    const document = toDocument({ title: 'Batismo', url, previousPage: 30, nextPage: 10 })!;
    expect(document.pages).toEqual([30, 20, 10]);
    expect(document.main).toBe(1);
    expect(pageUrl(document, 10)).toContain('selectedFile=10&');
  });

  it('shows only the page itself when the others are unknown', () => {
    expect(toDocument({ title: 'Batismo', url })).toMatchObject({ pages: [20], main: 0 });
  });

  it('ignores sources without a scanned page', () => {
    expect(toDocument({ title: 'Família' })).toBeUndefined();
    expect(toDocument({ title: 'Inventário', url: 'https://digitarq.arquivos.pt/documentDetails/abc' })).toBeUndefined();
  });
});
