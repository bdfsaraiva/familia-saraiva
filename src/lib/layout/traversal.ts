import type { FamilyTree } from '../tree';
import type { Person } from '../types';

export type Direction = 'ancestors' | 'descendants';

/**
 * Walk order shared by the card and fan layouts.
 *
 * Cousin marriages make the same ancestor reachable through several lines. Each ancestor is drawn
 * once: `owners` maps a parent to the node that drew them first, and later lines connect to it.
 * An ancestor reached at different depths is placed at the deepest one, so both lines meet there.
 */
export class Traversal<Node> {
  private readonly owners = new Map<string, Node>();
  private readonly depths = new Map<string, number>();

  constructor(
    private readonly tree: FamilyTree,
    private readonly start: Person,
    readonly direction: Direction,
  ) {
    if (direction === 'ancestors') this.measureDepths();
  }

  private measureDepths(): void {
    this.depths.set(this.start.id, 0);
    const queue = [this.start];
    while (queue.length) {
      const person = queue.shift()!;
      const depth = this.depths.get(person.id)! + 1;
      for (const parent of this.tree.parents(person)) {
        if ((this.depths.get(parent.id) ?? -1) < depth) {
          this.depths.set(parent.id, depth);
          queue.push(parent);
        }
      }
    }
  }

  private relatives(person: Person): Person[] {
    return this.direction === 'ancestors' ? this.tree.parents(person) : this.tree.children(person);
  }

  /** Next generation of a person, with the parent whose line meets another one placed next to it. */
  next(person: Person): Person[] {
    const relatives = this.relatives(person);
    if (this.direction !== 'ancestors' || relatives.length < 2) return relatives;
    const [first, second] = relatives.map((relative) => [...this.tree.ancestors(relative.id).keys()]);
    const reaches = (line: string[], ids: { has(id: string): boolean }) => line.some((id) => ids.has(id));
    const reversed = [relatives[1], relatives[0]];
    const firstMeets = reaches(first, this.owners);
    const secondMeets = reaches(second, this.owners);
    if (secondMeets && !firstMeets) return reversed;
    if (!firstMeets && !secondMeets && person !== this.start) {
      const others = this.ancestorsWithout(person.id);
      if (reaches(first, others) && !reaches(second, others)) return reversed;
    }
    return relatives;
  }

  private ancestorsWithout(excluded: string): Set<string> {
    const found = new Set([this.start.id]);
    for (const id of found) {
      for (const parent of this.tree.parents(this.tree.person(id))) if (parent.id !== excluded) found.add(parent.id);
    }
    return found;
  }

  depthOf(relatives: Person[], currentDepth: number): number {
    if (this.direction !== 'ancestors' || !relatives.length) return currentDepth + 1;
    return Math.max(...relatives.map((relative) => this.depths.get(relative.id)!));
  }

  /** Node that already drew these parents, if any. */
  ownerOf(relatives: Person[]): Node | undefined {
    if (this.direction !== 'ancestors' || !relatives.length) return undefined;
    return relatives.every((relative) => this.owners.has(relative.id)) ? this.owners.get(relatives[0].id) : undefined;
  }

  claim(relatives: Person[], node: Node): void {
    relatives.forEach((relative) => this.owners.set(relative.id, node));
  }
}
