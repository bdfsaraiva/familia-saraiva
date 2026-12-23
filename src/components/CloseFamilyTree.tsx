import { fullName, lifeSpan, wrapName } from '../lib/format';
import { layoutCloseFamily, SMALL_CARD } from '../lib/layout/closeFamily';
import type { Person } from '../lib/types';
import { onActivate } from '../lib/onActivate';
import { useTree } from '../TreeContext';

const HEADER = 24;
const LINE = 14;
/** Five-pointed star centred on the origin. */
const STAR = 'M0 -10L2.7 -3.7L9.5 -3.1L4.4 1.4L5.9 8.1L0 4.6L-5.9 8.1L-4.4 1.4L-9.5 -3.1L-2.7 -3.7Z';

/** Tree of the parents, siblings and children of one person. Each card opens that person. */
export function CloseFamilyTree({ person }: { person: Person }) {
  const { tree, openPerson } = useTree();
  const { nodes, headings, edges, directEdges, width, height } = layoutCloseFamily(tree, person);
  const hasDirect = nodes.some((node) => node.direct);
  return (
    <>
      <svg className="close-family" viewBox={`0 0 ${width} ${height + HEADER}`} role="group" aria-label="Pais, irmãos e filhos">
        {headings.map((heading) => (
          <text key={heading.text} className="muted" x={heading.x} y={12} textAnchor="middle" fontSize={12}>
            {heading.text}
          </text>
        ))}
        <g transform={`translate(0 ${HEADER - 2})`}>
          <path className="edge" d={edges} />
          <path className="edge direct" d={directEdges} />
          {nodes.map(({ person: member, x, y, direct }) => {
            const name = wrapName(fullName(member), 17);
            const span = lifeSpan(member);
            const rows = name.length + (span ? 1 : 0);
            const center = x + SMALL_CARD.width / 2;
            const baseline = (row: number) => y + SMALL_CARD.height / 2 + (row - (rows - 1) / 2) * LINE + 4;
            const current = member === person;
            return (
              <g key={member.id} className={`node ${current ? 'current' : ''} ${direct ? 'direct' : ''}`} aria-label={`${fullName(member)}${direct ? ', linha direta' : ''}`} aria-current={current || undefined} {...onActivate(() => openPerson(member.id))}>
                <rect className={`card ${member.sex}`} x={x + 1} y={y + 1} width={SMALL_CARD.width - 2} height={SMALL_CARD.height - 2} rx={8} />
                {name.map((line, row) => (
                  <text key={row} x={center} y={baseline(row)} textAnchor="middle" fontSize={12} fontWeight={600}>{line}</text>
                ))}
                {span && <text className="muted" x={center} y={baseline(rows - 1)} textAnchor="middle" fontSize={11}>{span}</text>}
                {direct && <path className="star" transform={`translate(${x + SMALL_CARD.width - 6} ${y + 6})`} d={STAR} />}
              </g>
            );
          })}
        </g>
      </svg>
      {hasDirect && (
        <p className="legend">
          <svg className="star" viewBox="-11 -11 22 22" aria-hidden="true"><path d={STAR} /></svg>
          Linha direta até {fullName(tree.root)}
        </p>
      )}
    </>
  );
}
