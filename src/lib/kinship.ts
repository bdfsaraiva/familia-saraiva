import { agree, fullName } from './format';
import type { FamilyTree } from './tree';
import type { Person } from './types';

const ANCESTORS: [string, string][] = [
  ['', ''], ['pai', 'mãe'], ['avô', 'avó'], ['bisavô', 'bisavó'], ['trisavô', 'trisavó'], ['tetravô', 'tetravó'],
  ['pentavô', 'pentavó'], ['hexavô', 'hexavó'], ['heptavô', 'heptavó'], ['octavô', 'octavó'], ['eneavô', 'eneavó'],
  ['decavô', 'decavó'],
];
const DESCENDANTS: [string, string][] = [['', ''], ['filho', 'filha'], ['neto', 'neta'], ['bisneto', 'bisneta']];

const ancestorTerm = (person: Person, distance: number): string => agree(person, ...(ANCESTORS[distance] ?? ['antepassado', 'antepassada']));
const descendantTerm = (person: Person, distance: number): string => agree(person, ...(DESCENDANTS[distance] ?? ['descendente', 'descendente']));

/** Blood relationship to the root, `''` for the root and `undefined` when there is none. */
export function bloodRelation(tree: FamilyTree, person: Person): string | undefined {
  if (person === tree.root) return '';
  let best: { length: number; up: string[]; down: string[] } | undefined;
  for (const [id, down] of tree.ancestors(person.id)) {
    const up = tree.rootAncestors.get(id);
    if (up && (!best || up.length + down.length < best.length)) best = { length: up.length + down.length, up, down };
  }
  if (!best) return undefined;
  const above = best.up.length - 1;
  const below = best.down.length - 1;
  if (below === 0) return ancestorTerm(person, above);
  if (above === 0) return descendantTerm(person, below);
  if (above === 1 && below === 1) return agree(person, 'irmão', 'irmã');
  if (below === 1) return agree(person, 'tio', 'tia') + (above > 2 ? `-${ancestorTerm(person, above - 1)}` : '');
  if (above === 1) return below === 2 ? agree(person, 'sobrinho', 'sobrinha') : agree(person, 'sobrinho-neto', 'sobrinha-neta');
  const degree = Math.min(above, below) - 1;
  const cousin = degree === 1 ? agree(person, 'primo direito', 'prima direita') : `${agree(person, 'primo', 'prima')} em ${degree}.º grau`;
  if (above === below) return cousin;
  if (above > below) {
    const link = tree.person(best.up[above - below]);
    return `${cousin} ${agree(link, 'do', 'da')} ${ancestorTerm(link, above - below)}`;
  }
  return `${descendantTerm(person, below - above)} de primos ${degree === 1 ? 'direitos' : `em ${degree}.º grau`}`;
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Relationship to the root, ready to display. */
export function relationLabel(tree: FamilyTree, person: Person): string {
  const blood = bloodRelation(tree, person);
  if (blood === '') return 'Raiz da árvore';
  if (blood) return capitalize(blood);
  const relative = tree.partners(person).find((partner) => bloodRelation(tree, partner) !== undefined);
  if (!relative) return 'Família por afinidade';
  const relation = bloodRelation(tree, relative);
  return `${agree(person, 'Companheiro', 'Companheira')} de ${fullName(relative)}${relation ? ` (${relation})` : ''}`;
}
