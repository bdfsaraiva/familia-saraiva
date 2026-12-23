import { memo } from 'react';
import { fullName } from '../lib/format';
import type { CardsLayout } from '../lib/layout/cards';
import { onActivate } from '../lib/onActivate';
import { useTree } from '../TreeContext';
import { PersonCard } from './PersonCard';

export const CardsChart = memo(function CardsChart({ layout }: { layout: CardsLayout }) {
  const { openPerson } = useTree();
  return (
    <>
      <path className="edge" d={layout.edges} />
      {layout.unknowns.map(({ child, x, y, path, missing }) => (
        <g key={child.id} className="node unknown" aria-label={`Por descobrir: pais de ${fullName(child)}`} {...onActivate(() => openPerson(child.id))}>
          <path className="edge" d={path} />
          <circle cx={x} cy={y} r={11}><title>{missing === 'one' ? 'Falta um dos pais' : 'Pais por descobrir'}</title></circle>
          <text x={x} y={y + 5} textAnchor="middle" fontSize={13}>?</text>
        </g>
      ))}
      {layout.cards.map(({ person, depth, x, y }) => (
        <PersonCard key={`${person.id}-${depth}-${y}`} person={person} x={x} y={y} current={depth === 0} />
      ))}
    </>
  );
});
