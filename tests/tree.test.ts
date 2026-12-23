import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatDate, lifeSpan } from '../src/lib/format';
import { bloodRelation } from '../src/lib/kinship';
import { CARD, layoutCards } from '../src/lib/layout/cards';
import { layoutCloseFamily } from '../src/lib/layout/closeFamily';
import { layoutEveryone } from '../src/lib/layout/everyone';
import { layoutFan } from '../src/lib/layout/fan';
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

describe('kinship', () => {
  it.each([
    ['root', ''], ['daughter', 'filha'], ['sister', 'irmã'], ['mother', 'mãe'], ['uncle', 'tio'], ['ancestress', 'bisavó'],
  ])('names the relation of %s', (id, expected) => {
    expect(bloodRelation(tree, tree.person(id))).toBe(expected);
  });
});

describe.each([['sample', tree], ['published', published]])('layouts of the %s tree', (_, source) => {
  it('shows everyone once, without overlaps and with parents to the right of their children', () => {
    const { cards } = layoutEveryone(source);
    expect(cards.map((card) => card.person.id).sort()).toEqual(source.data.people.map((p) => p.id).sort());
    const byId = new Map(cards.map((card) => [card.person.id, card]));
    for (const { partners, children } of source.data.families) {
      for (const parent of partners) for (const child of children) expect(byId.get(parent)!.x).toBeGreaterThan(byId.get(child)!.x);
    }
    const sorted = [...cards].sort((a, b) => a.x - b.x || a.y - b.y);
    sorted.slice(1).forEach((card, index) => {
      if (card.x === sorted[index].x) expect(card.y - sorted[index].y).toBeGreaterThanOrEqual(CARD.height);
    });
  });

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
