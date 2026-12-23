import type { FamilyTree } from '../tree';
import type { Person } from '../types';
import { Traversal, type Direction } from './traversal';

export const FAN = { inner: 64, ring: 136, span: 214 };
const UNKNOWN_WEIGHT = 0.55;
const BRANCH_COLORS = 7;

interface Slice {
  person: Person;
  unknown: boolean;
  weight: number;
  children: Slice[];
  /** Slice that already holds this person's parents. */
  shared?: Slice;
  from: number;
  to: number;
}

export interface FanCell {
  person: Person;
  unknown: boolean;
  inner: number;
  outer: number;
  from: number;
  to: number;
  color: number;
  opacity: number;
}

export interface FanLayout {
  cells: FanCell[];
  people: number;
  generations: number;
}

/** Fan chart where the angle of each branch follows the number of people known in it. */
export function layoutFan(tree: FamilyTree, start: Person, direction: Direction): FanLayout {
  const traversal = new Traversal<Slice>(tree, start, direction);

  const build = (person: Person, seen: Set<string>): Slice => {
    const slice: Slice = { person, unknown: false, weight: 1, children: [], from: 0, to: 0 };
    if (seen.has(person.id)) return slice;
    const path = new Set(seen).add(person.id);
    const relatives = traversal.next(person);
    slice.shared = traversal.ownerOf(relatives);
    if (slice.shared) return slice;
    traversal.claim(relatives, slice);
    slice.children = relatives.map((relative) => build(relative, path));
    if (direction === 'ancestors' && slice.children.length < 2 && !person.living) {
      const gap: Slice = { person, unknown: true, weight: UNKNOWN_WEIGHT, children: [], from: 0, to: 0 };
      if (slice.children[0]?.person.sex === 'F') slice.children.unshift(gap);
      else slice.children.push(gap);
    }
    if (slice.children.length) slice.weight = Math.max(1, slice.children.reduce((sum, child) => sum + child.weight, 0));
    return slice;
  };

  const spread = (slice: Slice, from: number, to: number): void => {
    slice.from = from;
    slice.to = to;
    const total = slice.children.reduce((sum, child) => sum + child.weight, 0);
    let angle = from;
    for (const child of slice.children) {
      const end = angle + ((to - from) * child.weight) / total;
      spread(child, angle, end);
      angle = end;
    }
  };

  // When two lines share parents and sit side by side, the parents cover both of them.
  const join = (slice: Slice): void => {
    const { shared } = slice;
    if (shared && Math.abs(shared.to - slice.from) < 0.01) {
      const own = [shared.from, shared.to] as const;
      spread(shared, own[0], slice.to);
      [shared.from, shared.to] = own;
    }
    slice.children.forEach(join);
  };

  const root = build(start, new Set());
  spread(root, -FAN.span / 2, FAN.span / 2);
  join(root);

  let split = root;
  while (split.children.length === 1) split = split.children[0];

  const cells: FanCell[] = [];
  let branch = 0;
  let generations = 0;
  const radius = (depth: number) => FAN.inner + (depth - 1) * FAN.ring;

  const collect = (slice: Slice, depth: number, color: number): void => {
    if (slice.unknown) {
      cells.push({ ...slice, inner: radius(depth), outer: radius(depth) + FAN.ring * 0.42, color: -1, opacity: 1 });
      return;
    }
    const relatives = (slice.shared ?? slice).children.filter((child) => !child.unknown).map((child) => child.person);
    const nextDepth = traversal.depthOf(relatives, depth);
    if (depth) {
      generations = Math.max(generations, depth);
      const rings = Math.max(1, nextDepth - depth);
      const opacity = Math.max(0.34, 1 - Math.max(0, depth - 2) * 0.1);
      cells.push({ ...slice, inner: radius(depth), outer: radius(depth) + FAN.ring * rings, color, opacity });
    }
    slice.children.forEach((child, index) => {
      let next = color;
      if (direction === 'ancestors') {
        if (depth === 0) next = index ? 2 : 0;
        else if (depth === 1) next = color + index;
      } else if (slice === split) next = branch++ % BRANCH_COLORS;
      collect(child, child.unknown ? depth + 1 : nextDepth, next);
    });
  };
  collect(root, 0, 0);

  const people = new Set(cells.filter((cell) => !cell.unknown).map((cell) => cell.person.id)).size;
  return { cells, people, generations };
}

const point = (radius: number, degrees: number): [number, number] => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [Number((radius * Math.cos(angle)).toFixed(2)), Number((radius * Math.sin(angle)).toFixed(2))];
};

export const polar = point;

export function arcPath({ inner, outer, from, to }: Pick<FanCell, 'inner' | 'outer' | 'from' | 'to'>): string {
  const large = to - from > 180 ? 1 : 0;
  return (
    `M${point(outer, from)}A${outer} ${outer} 0 ${large} 1 ${point(outer, to)}` +
    `L${point(inner, to)}A${inner} ${inner} 0 ${large} 0 ${point(inner, from)}Z`
  );
}
