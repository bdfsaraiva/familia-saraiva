import { memo } from 'react';
import { fullName, lifeSpan, truncate } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { arcPath, FAN, polar, type FanCell, type FanLayout } from '../lib/layout/fan';
import { onActivate } from '../lib/onActivate';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';

/** Text along the arc when the cell is wide, along the radius when it is narrow. */
function CellLabel({ cell }: { cell: FanCell }) {
  const { person, inner, from, to } = cell;
  const middle = (from + to) / 2;
  const radius = inner + FAN.ring / 2;
  const length = (((to - from) * Math.PI) / 180) * radius;
  const [x, y] = polar(radius, middle);
  const years = lifeSpan(person);
  const given = person.living ? 'Pessoa viva' : person.given || '?';
  const wide = length > 118;

  let size: number;
  let rotation: number;
  let lines: string[];
  if (wide) {
    size = Math.min(17, length / 9);
    rotation = middle > 90 || middle < -90 ? middle + 180 : middle;
    const width = Math.floor(length / size / 0.56);
    lines = [truncate(given, width), truncate(person.surname, width), years];
  } else {
    const twoLines = length > 25;
    size = twoLines ? Math.min(13, length / 2.7) : Math.min(12, length * 0.72);
    rotation = middle < 0 ? middle + 90 : middle - 90;
    const width = Math.floor((FAN.ring - 14) / size / 0.53);
    lines = twoLines
      ? [truncate(given, width), truncate(person.surname || years, width), length > 46 && person.surname ? years : '']
      : [truncate(`${given} ${person.surname}`.trim(), width)];
  }
  const shown = lines.filter(Boolean);
  return (
    <g className="label" transform={`translate(${x} ${y}) rotate(${rotation})`} textAnchor="middle">
      {shown.map((line, row) => {
        const isYears = line === years;
        return (
          <text key={row} className={isYears ? 'muted' : undefined} y={(row - (shown.length - 1) / 2) * size * 1.22 + size * 0.35} fontSize={isYears ? size * 0.84 : size} fontWeight={isYears || (!wide && row) ? 400 : 600}>
            {line}
          </text>
        );
      })}
    </g>
  );
}

export const FanChart = memo(function FanChart({ layout, person }: { layout: FanLayout; person: Person }) {
  const { tree, openPerson } = useTree();
  const center = (person.living ? 'Pessoa viva' : person.given).split(' ').slice(0, 3);
  return (
    <>
      {layout.cells.map((cell) => {
        const { person: member, unknown } = cell;
        const label = unknown ? `Por descobrir: pais de ${fullName(member)}` : fullName(member);
        const [x, y] = polar((cell.inner + cell.outer) / 2, (cell.from + cell.to) / 2);
        return (
          <g key={`${unknown}-${member.id}-${cell.from}`} className={`node ${unknown ? 'unknown' : ''}`} aria-label={label} {...onActivate(() => openPerson(member.id))}>
            <path className="cell" d={arcPath(cell)} style={unknown ? undefined : { fill: `var(--branch-${cell.color})`, fillOpacity: cell.opacity }}>
              <title>{unknown ? label : `${label} · ${relationLabel(tree, member)}`}</title>
            </path>
            {unknown ? <text x={x} y={y + 5} textAnchor="middle" fontSize={16}>?</text> : <CellLabel cell={cell} />}
          </g>
        );
      })}
      <g className="node center" aria-label={fullName(person)} {...onActivate(() => openPerson(person.id))}>
        <circle r={FAN.inner - 3} />
        {center.map((word, row) => (
          <text key={row} y={(row - (center.length - 1) / 2) * 17 + (person.surname ? 0 : 5)} textAnchor="middle" fontSize={16} fontWeight={600}>{word}</text>
        ))}
        {person.surname && <text y={center.length * 8.5 + 12} textAnchor="middle" fontSize={12}>{truncate(person.surname, 16)}</text>}
      </g>
    </>
  );
});
