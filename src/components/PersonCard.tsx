import { fullName, lifeSpan, truncate, wrapName } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { CARD } from '../lib/layout/cards';
import { onActivate } from '../lib/onActivate';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';

interface Props {
  person: Person;
  x: number;
  /** Vertical centre of the card. */
  y: number;
  current?: boolean;
}

/** Card of one person in the tree charts. */
export function PersonCard({ person, x, y, current }: Props) {
  const { tree, openPerson } = useTree();
  const lines = wrapName(fullName(person), 20);
  const details = [relationLabel(tree, person), lifeSpan(person)].filter(Boolean).join(' · ');
  return (
    <g className={`node ${current ? 'current' : ''}`} aria-label={`${fullName(person)}, ${details}`} {...onActivate(() => openPerson(person.id))}>
      <rect className={`card ${person.sex}`} x={x} y={y - CARD.height / 2} width={CARD.width} height={CARD.height} rx={10} />
      <g className={`avatar ${person.sex}`} transform={`translate(${x + 32} ${y})`}>
        <circle r={20} />
        <circle className="shape" cy={-5} r={6.5} />
        <path className="shape" d="M-12 14a12 11 0 0 1 24 0a20 20 0 0 1 -24 0z" />
      </g>
      {lines.map((line, row) => (
        <text key={row} x={x + 62} y={y + (lines.length > 1 ? -13 : -3) + row * 17} fontSize={14.5} fontWeight={600}>{line}</text>
      ))}
      <text className="muted" x={x + 62} y={y + (lines.length > 1 ? 22 : 17)} fontSize={12.5}>{truncate(details, 25)}</text>
    </g>
  );
}
