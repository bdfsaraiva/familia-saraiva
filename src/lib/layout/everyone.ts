import type { FamilyTree } from '../tree';
import type { Family, Person } from '../types';
import { CARD } from './cards';

const GAP = { column: 96, couple: 6, unit: 22, lane: 9 };
const ROW = CARD.height + GAP.couple;
const YEARS_PER_GENERATION = 29;
const RELAXATION_ROUNDS = 80;
/** Reference year of the root's generation, used to place relatives without a known connection. */
const ROOT_YEAR = 1997;

/** Partners who share a column and are drawn next to each other. */
interface Unit {
  members: Person[];
  generation: number;
  /** Vertical centre. */
  y: number;
  height: number;
}

export interface EveryoneCard {
  person: Person;
  x: number;
  y: number;
}

export interface EveryoneEdge {
  id: string;
  path: string;
  /** Joins two people of the root's direct line. */
  direct: boolean;
}

export interface EveryoneLayout {
  cards: EveryoneCard[];
  edges: EveryoneEdge[];
  people: number;
  generations: number;
}

/**
 * Column of each person, counted from the root towards the ancestors. Partners share a column and
 * parents always sit to the right of their children, even when relatives of different generations marry.
 */
function assignGenerations(tree: FamilyTree, people: Person[]): Map<string, number> {
  const generations = new Map<string, number>();
  const { families } = tree.data;

  const spread = (start: Person, generation: number) => {
    generations.set(start.id, generation);
    const queue = [start];
    while (queue.length) {
      const person = queue.shift()!;
      const own = generations.get(person.id)!;
      const visit = (relative: Person, value: number) => {
        if (generations.has(relative.id)) return;
        generations.set(relative.id, value);
        queue.push(relative);
      };
      tree.parents(person).forEach((parent) => visit(parent, own + 1));
      tree.partners(person).forEach((partner) => visit(partner, own));
      tree.children(person).forEach((child) => visit(child, own - 1));
    }
  };

  spread(tree.root, 0);
  for (const person of people) {
    if (generations.has(person.id)) continue;
    const year = Number((person.birth ?? person.baptism ?? person.death)?.date?.slice(0, 4) ?? ROOT_YEAR - 3 * YEARS_PER_GENERATION);
    spread(person, Math.round((ROOT_YEAR - year) / YEARS_PER_GENERATION));
  }

  for (let round = 0, changed = true; changed && round < people.length; round += 1) {
    changed = false;
    for (const { partners, children } of families) {
      const eldest = Math.max(-Infinity, ...children.map((id) => generations.get(id)! + 1));
      const column = Math.max(eldest, ...partners.map((id) => generations.get(id)!));
      for (const id of partners) {
        if (generations.get(id)! < column) {
          generations.set(id, column);
          changed = true;
        }
      }
    }
  }
  return generations;
}

/** Groups partners of the same column, keeping whoever has several partners in the middle. */
function buildUnits(tree: FamilyTree, people: Person[], generations: Map<string, number>): Map<string, Unit> {
  const units = new Map<string, Unit>();
  for (const start of people) {
    if (units.has(start.id)) continue;
    const group = new Set([start]);
    for (const person of group) {
      for (const partner of tree.partners(person)) {
        if (generations.get(partner.id) === generations.get(start.id)) group.add(partner);
      }
    }
    const members = [...group].sort((a, b) => Number(a.sex === 'F') - Number(b.sex === 'F'));
    const hub = members.find((member) => tree.partners(member).length > 1);
    if (hub && members.length > 2) {
      members.splice(members.indexOf(hub), 1);
      members.splice(Math.ceil(members.length / 2), 0, hub);
    }
    const unit: Unit = { members, generation: generations.get(start.id)!, y: 0, height: members.length * ROW - GAP.couple };
    members.forEach((member) => units.set(member.id, unit));
  }
  return units;
}

/** Orders every column so that the family of the first partner stays above and that of the last one below. */
function orderColumns(tree: FamilyTree, people: Person[], units: Map<string, Unit>): Unit[][] {
  const columns = new Map<number, Unit[]>();
  const seen = new Set<Unit>();

  const visit = (unit: Unit, from?: Person): void => {
    if (seen.has(unit)) return;
    seen.add(unit);
    // Someone reached through their parents comes first, next to their brothers and sisters.
    if (from && unit.members.length === 2 && unit.members[1] === from) unit.members.reverse();
    const parentsOf = (person: Person) => tree.parents(person).forEach((parent) => visit(units.get(parent.id)!));
    const above = unit.members.length > 1 ? unit.members.slice(0, -1) : [];
    if (!from) above.forEach(parentsOf);
    columns.set(unit.generation, [...(columns.get(unit.generation) ?? []), unit]);
    for (const member of unit.members) {
      for (const child of tree.children(member)) visit(units.get(child.id)!, child);
    }
    unit.members.forEach(parentsOf);
  };

  visit(units.get(tree.root.id)!);
  people.forEach((person) => visit(units.get(person.id)!));
  return [...columns].sort(([a], [b]) => a - b).map(([, column]) => column);
}

/** Closest positions to the wanted ones that keep the order and the spacing of a column. */
function settleColumn(column: Unit[], wanted: number[]): void {
  const offsets: number[] = [];
  column.forEach((unit, index) => {
    const previous = column[index - 1];
    offsets.push(index ? offsets[index - 1] + (previous.height + unit.height) / 2 + GAP.unit : 0);
  });
  // Pool adjacent violators: units that would overlap move together, at their average position.
  const blocks: { sum: number; count: number }[] = [];
  wanted.forEach((value, index) => {
    blocks.push({ sum: value - offsets[index], count: 1 });
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const before = blocks[blocks.length - 2];
      if (before.sum / before.count <= last.sum / last.count) break;
      blocks.splice(-2, 2, { sum: before.sum + last.sum, count: before.count + last.count });
    }
  });
  let index = 0;
  for (const { sum, count } of blocks) {
    for (let step = 0; step < count; step += 1, index += 1) column[index].y = sum / count + offsets[index];
  }
}

const average = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Everyone in the data, one column per generation, with partners side by side. */
export function layoutEveryone(tree: FamilyTree): EveryoneLayout {
  const { people, families } = tree.data;
  const generations = assignGenerations(tree, people);
  const units = buildUnits(tree, people, generations);
  const columns = orderColumns(tree, people, units);

  const centerOf = (id: string): number => {
    const unit = units.get(id)!;
    const index = unit.members.findIndex((member) => member.id === id);
    return unit.y - unit.height / 2 + index * ROW + CARD.height / 2;
  };
  const coupleCenter = (family: Family): number => average(family.partners.map(centerOf));
  const withLinks = families.filter((family) => family.partners.length && family.children.length);

  const pulls = new Map<Unit, (() => number)[]>();
  const pull = (id: string, target: () => number) => {
    const unit = units.get(id)!;
    pulls.set(unit, [...(pulls.get(unit) ?? []), () => unit.y + target() - centerOf(id)]);
  };
  for (const family of withLinks) {
    family.children.forEach((child) => pull(child, () => coupleCenter(family)));
    family.partners.forEach((partner) => pull(partner, () => average(family.children.map(centerOf))));
  }

  columns.forEach((column) => settleColumn(column, column.map((_, index) => index * ROW)));
  for (let round = 0; round < RELAXATION_ROUNDS; round += 1) {
    const sweep = round % 2 ? columns : [...columns].reverse();
    for (const column of sweep) {
      settleColumn(column, column.map((unit) => {
        const targets = pulls.get(unit);
        return targets ? average(targets.map((target) => target())) : unit.y;
      }));
    }
  }

  const first = Math.min(...generations.values());
  const columnX = (generation: number) => (generation - first) * (CARD.width + GAP.column);
  const edges: EveryoneEdge[] = [];
  const isDirect = (id: string) => tree.rootAncestors.has(id);

  // Families whose vertical lines would overlap get separate lanes between the two columns.
  const lanes = new Map<number, [number, number][][]>();
  const routed = withLinks
    .map((family) => {
      const from = coupleCenter(family);
      const rows = family.children.map(centerOf);
      return { family, from, rows, top: Math.min(from, ...rows), bottom: Math.max(from, ...rows) };
    })
    .sort((a, b) => a.bottom - a.top - (b.bottom - b.top));
  for (const { family, from, rows, top, bottom } of routed) {
    const generation = Math.min(...family.partners.map((id) => generations.get(id)!));
    const used = lanes.get(generation) ?? [];
    lanes.set(generation, used);
    let lane = used.findIndex((spans) => spans.every(([start, end]) => bottom < start - 4 || top > end + 4));
    if (lane < 0) lane = used.push([]) - 1;
    used[lane].push([top, bottom]);
    const right = columnX(generation);
    const x = right - 14 - (lane % 8) * GAP.lane;
    edges.push({ id: family.id, direct: false, path: `M${right} ${from}H${x}M${x} ${top}V${bottom}` });
    family.children.forEach((child, index) => {
      const end = columnX(generations.get(child)!) + CARD.width;
      const direct = isDirect(child) && family.partners.some(isDirect);
      edges.push({ id: `${family.id}-${child}`, direct, path: direct ? `M${right} ${from}H${x}V${rows[index]}H${end}` : `M${x} ${rows[index]}H${end}` });
    });
  }
  for (const { id, partners } of families) {
    if (partners.length < 2) continue;
    const [a, b] = partners;
    const x = columnX(generations.get(a)!) + CARD.width / 2;
    if (units.get(a) === units.get(b)) edges.push({ id: `${id}-couple`, direct: false, path: `M${x} ${centerOf(a)}V${centerOf(b)}` });
  }

  return {
    cards: people.map((person) => ({ person, x: columnX(generations.get(person.id)!), y: centerOf(person.id) })),
    edges: edges.sort((a, b) => Number(a.direct) - Number(b.direct)),
    people: people.length,
    generations: columns.length,
  };
}
