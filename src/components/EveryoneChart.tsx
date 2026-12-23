import { memo } from 'react';
import type { EveryoneLayout } from '../lib/layout/everyone';
import type { Person } from '../lib/types';
import { PersonCard } from './PersonCard';

/** The whole family, with the direct line of the root highlighted. */
export const EveryoneChart = memo(function EveryoneChart({ layout, person }: { layout: EveryoneLayout; person: Person }) {
  return (
    <>
      {layout.edges.map((edge) => (
        <path key={edge.id} className={`edge ${edge.direct ? 'direct' : ''}`} d={edge.path} />
      ))}
      {layout.cards.map((card) => (
        <PersonCard key={card.person.id} person={card.person} x={card.x} y={card.y} current={card.person === person} />
      ))}
    </>
  );
});
