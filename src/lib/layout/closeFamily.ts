import type { FamilyTree } from '../tree';
import type { Person } from '../types';

export const SMALL_CARD = { width: 124, height: 54 };
const GAP = { x: 22, y: 10 };
const STEP = SMALL_CARD.height + GAP.y;

export interface CloseFamilyNode {
  person: Person;
  x: number;
  y: number;
  /** Child or sibling through whom the root descends, told apart from the others in the column. */
  direct: boolean;
}

export interface CloseFamilyLayout {
  nodes: CloseFamilyNode[];
  headings: { text: string; x: number }[];
  edges: string;
  /** Connectors from the direct-line children to the person. */
  directEdges: string;
  width: number;
  height: number;
}

/** Small tree with nothing but children, siblings and parents, in that order from left to right. */
export function layoutCloseFamily(tree: FamilyTree, person: Person): CloseFamilyLayout {
  const columns = [tree.children(person), tree.siblingGroup(person), tree.parents(person)];
  const columnX = (index: number) => index * (SMALL_CARD.width + GAP.x);
  const columnHeight = (count: number) => Math.max(0, count * STEP - GAP.y);
  const height = Math.max(...columns.map((column) => columnHeight(column.length)));
  const middle = (node: CloseFamilyNode) => node.y + SMALL_CARD.height / 2;
  const stack = (index: number, top: number): CloseFamilyNode[] =>
    columns[index].map((member, row) => ({
      person: member,
      x: columnX(index),
      y: top + row * STEP,
      direct: index < 2 && columns[index].length > 1 && member !== person && tree.isAncestorOfRoot(member),
    }));
  const centered = (index: number) => stack(index, (height - columnHeight(columns[index].length)) / 2);

  const siblings = centered(1);
  const parents = centered(2);
  const focus = middle(siblings.find((node) => node.person === person)!);
  // Children line up with the person, as far as the height allows.
  const childrenHeight = columnHeight(columns[0].length);
  const children = stack(0, Math.max(0, Math.min(height - childrenHeight, focus - childrenHeight / 2)));

  const edges: string[] = [];
  const directEdges: string[] = [];
  const trunk = (x: number, rows: number[]) => `M${x} ${Math.min(...rows)}V${Math.max(...rows)}`;
  if (children.length) {
    const x = SMALL_CARD.width + GAP.x / 2;
    edges.push(...children.map((node) => `M${SMALL_CARD.width} ${middle(node)}H${x}`));
    edges.push(trunk(x, [...children.map(middle), focus]), `M${x} ${focus}H${columnX(1)}`);
    directEdges.push(
      ...children.filter((node) => node.direct).map((node) => `M${SMALL_CARD.width} ${middle(node)}H${x}V${focus}H${columnX(1)}`),
    );
  }
  if (parents.length) {
    const x = columnX(2) - GAP.x / 2;
    edges.push(...siblings.map((node) => `M${node.x + SMALL_CARD.width} ${middle(node)}H${x}`));
    edges.push(trunk(x, [...siblings, ...parents].map(middle)), ...parents.map((node) => `M${x} ${middle(node)}H${node.x}`));
  }
  const headings = [
    { text: 'Filhos', show: children.length > 0 },
    { text: 'Irmãos', show: siblings.length > 1 },
    { text: 'Pais', show: parents.length > 0 },
  ].flatMap(({ text, show }, index) => (show ? [{ text, x: columnX(index) + SMALL_CARD.width / 2 }] : []));

  return {
    nodes: [...children, ...siblings, ...parents],
    headings,
    edges: edges.join(''),
    directEdges: directEdges.join(''),
    width: columnX(2) + SMALL_CARD.width,
    height,
  };
}
