import { memo } from 'react';
import { fullName, lifeSpan, truncate, wrapName } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { CARD, type CardsLayout } from '../lib/layout/cards';
import { onActivate } from '../lib/onActivate';
import { useTree } from '../TreeContext';

export const CardsChart = memo(function CardsChart({ layout }: { layout: CardsLayout }) {
  const { tree, openPerson } = useTree();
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
      {layout.cards.map(({ person, depth, x, y }) => {
        const lines = wrapName(fullName(person), 20);
        const details = [relationLabel(tree, person), lifeSpan(person)].filter(Boolean).join(' · ');
        return (
          <g key={`${person.id}-${depth}-${y}`} className={`node ${depth ? '' : 'current'}`} aria-label={`${fullName(person)}, ${details}`} {...onActivate(() => openPerson(person.id))}>
            <rect className={`card ${person.sex}`} x={x} y={y - CARD.height / 2} width={CARD.width} height={CARD.height} rx={10} />
            <g className={`avatar ${person.sex}`} transform={`translate(${x + 32} ${y})`}>
              <circle r={20} />
              <circle className="shape" cy={-5} r={6.5} />
              <path className="shape" d="M-12 14a12 11 0 0 1 24 0a20 20 0 0 1 -24 0z" />
            </g>
            {lines.map((line, row) => (
              <text key={row} x={x + 62} y={y + (lines.length > 1 ? -13 : -3) + row * 17} fontSize={14.5} fontWeight={600}>{line}</text>
            ))}
            <text className="muted" x={x + 62} y={y + (lines.length > 1 ? 22 : 17)} fontSize={12.5}>{truncate(details, 27)}</text>
          </g>
        );
      })}
    </>
  );
});
