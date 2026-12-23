import type { FamilyTree } from '../tree';
import type { Person } from '../types';
import { Traversal, type Direction } from './traversal';

export const CARD = { width: 224, height: 72 };
const GAP_X = 56;
const ROW = 84;

export interface CardNode {
  person: Person;
  depth: number;
  x: number;
  y: number;
}

export interface UnknownNode {
  child: Person;
  x: number;
  y: number;
  path: string;
  missing: 'one' | 'both';
}

export interface CardsLayout {
  cards: CardNode[];
  unknowns: UnknownNode[];
  edges: string;
  people: number;
  generations: number;
}

/** Left-to-right pedigree where each person sits midway between the relatives drawn to their right. */
export function layoutCards(tree: FamilyTree, start: Person, direction: Direction): CardsLayout {
  const traversal = new Traversal<CardNode>(tree, start, direction);
  const cards: CardNode[] = [];
  const unknowns: UnknownNode[] = [];
  const edges: string[] = [];
  let cursor = 0;

  const place = (person: Person, depth: number, seen: Set<string>): number => {
    const path = new Set(seen).add(person.id);
    const relatives = traversal.next(person).filter((relative) => !path.has(relative.id));
    const nextDepth = traversal.depthOf(relatives, depth);
    const nextX = nextDepth * (CARD.width + GAP_X);
    const elbow = nextX - GAP_X / 2;
    const node: CardNode = { person, depth, x: depth * (CARD.width + GAP_X), y: 0 };
    const right = node.x + CARD.width;
    const owner = traversal.ownerOf(relatives);

    if (relatives.length && !owner) {
      traversal.claim(relatives, node);
      const rows = relatives.map((relative) => place(relative, nextDepth, path));
      const [top, bottom] = [rows[0], rows[rows.length - 1]];
      node.y = (top + bottom) / 2;
      edges.push(`M${right} ${node.y}H${elbow}M${elbow} ${top}V${bottom}`, ...rows.map((y) => `M${elbow} ${y}H${nextX}`));
      if (rows.length > 1) cursor += 6;
    } else {
      node.y = cursor + CARD.height / 2;
      cursor += ROW;
      if (owner) edges.push(`M${right} ${node.y}H${elbow}V${owner.y}`);
    }

    if (direction === 'ancestors' && relatives.length < 2 && !person.living) {
      const known = relatives[0];
      const x = right + (known ? GAP_X / 2 : 25);
      const y = known ? node.y + (known.sex === 'F' ? -30 : 30) : node.y;
      const line = known ? `M${x} ${node.y}V${y}` : `M${right} ${node.y}h14`;
      unknowns.push({ child: person, x, y, path: line, missing: known ? 'one' : 'both' });
    }
    cards.push(node);
    return node.y;
  };

  place(start, 0, new Set());
  return {
    cards,
    unknowns,
    edges: edges.join(''),
    people: new Set(cards.filter((card) => card.depth).map((card) => card.person.id)).size,
    generations: Math.max(...cards.map((card) => card.depth)),
  };
}
