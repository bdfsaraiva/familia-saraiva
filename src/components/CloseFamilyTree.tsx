import { fullName, lifeSpan, wrapName } from '../lib/format';
import { layoutCloseFamily, SMALL_CARD } from '../lib/layout/closeFamily';
import type { Person } from '../lib/types';
import { onActivate } from '../lib/onActivate';
import { useTree } from '../TreeContext';

const HEADER = 24;
const LINE = 14;

/** Tree of the parents, siblings and children of one person. Each card opens that person. */
export function CloseFamilyTree({ person }: { person: Person }) {
  const { tree, openPerson } = useTree();
  const { nodes, headings, edges, width, height } = layoutCloseFamily(tree, person);
  return (
    <svg className="close-family" viewBox={`0 0 ${width} ${height + HEADER}`} role="group" aria-label="Pais, irmãos e filhos">
      {headings.map((heading) => (
        <text key={heading.text} className="muted" x={heading.x} y={12} textAnchor="middle" fontSize={12}>
          {heading.text}
        </text>
      ))}
      <g transform={`translate(0 ${HEADER - 2})`}>
        <path className="edge" d={edges} />
        {nodes.map(({ person: member, x, y }) => {
          const name = wrapName(fullName(member), 17);
          const span = lifeSpan(member);
          const rows = name.length + (span ? 1 : 0);
          const center = x + SMALL_CARD.width / 2;
          const baseline = (row: number) => y + SMALL_CARD.height / 2 + (row - (rows - 1) / 2) * LINE + 4;
          const current = member === person;
          return (
            <g key={member.id} className={`node ${current ? 'current' : ''}`} aria-label={fullName(member)} aria-current={current || undefined} {...onActivate(() => openPerson(member.id))}>
              <rect className={`card ${member.sex}`} x={x + 1} y={y + 1} width={SMALL_CARD.width - 2} height={SMALL_CARD.height - 2} rx={8} />
              {name.map((line, row) => (
                <text key={row} x={center} y={baseline(row)} textAnchor="middle" fontSize={12} fontWeight={600}>{line}</text>
              ))}
              {span && <text className="muted" x={center} y={baseline(rows - 1)} textAnchor="middle" fontSize={11}>{span}</text>}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
