import { useEffect, useMemo, useRef, useState } from 'react';
import land from '../assets/land.json';
import { useElementSize } from '../hooks/useElementSize';
import { usePanZoom, type Box } from '../hooks/usePanZoom';
import { eventsByPlace } from '../lib/events';
import { formatDate, plural } from '../lib/format';
import { onActivate } from '../lib/onActivate';
import { project } from '../lib/projection';
import { useTree } from '../TreeContext';
import { PersonLink } from './PersonLink';
import { SidePanel } from './SidePanel';

const LIMITS = { min: 0.1, max: 300 };
const REGIONS: Record<string, Box> = {
  Tudo: { x: -270, y: -370, width: 530, height: 710 },
  Portugal: { x: -84, y: -356, width: 40, height: 50 },
  'Lisboa e Seixal': { x: -77.6, y: -316.7, width: 4.4, height: 2.6 },
  Angola: { x: 180, y: 250, width: 150, height: 150 },
  'Cabo Verde': { x: -262, y: -2, width: 24, height: 24 },
};

export function MapView({ onOpenPlace }: { onOpenPlace: () => void }) {
  const { tree } = useTree();
  const svg = useRef<SVGSVGElement>(null);
  const size = useElementSize(svg);
  const { transform, attribute, setTransform, zoomBy, fit } = usePanZoom(svg, LIMITS);
  const [region, setRegion] = useState('Tudo');
  const [selected, setSelected] = useState<string>();

  const pins = useMemo(() => {
    const events = eventsByPlace(tree);
    return tree.data.places
      .flatMap((place) => {
        const entries = events.get(place.name);
        return entries ? [{ place, entries, radius: 8 + Math.sqrt(entries.length) * 3, ...project(place.lat, place.lon) }] : [];
      })
      .sort((a, b) => b.entries.length - a.entries.length);
  }, [tree]);

  useEffect(() => {
    if (size) setTransform(fit(REGIONS[region], [30, 20, 90, 20]));
  }, [size, region, fit, setTransform]);

  // Pins with fewer records give way to the ones that would sit under them at this zoom level.
  const visible = pins.reduce<typeof pins>((shown, pin) => {
    const free = shown.every((other) => Math.hypot(other.x - pin.x, other.y - pin.y) * transform.k >= 30);
    return free ? [...shown, pin] : shown;
  }, []);
  const showsName = (pin: (typeof pins)[number]) =>
    visible.every((other) => {
      const dx = (other.x - pin.x) * transform.k;
      return other === pin || Math.abs(other.y - pin.y) * transform.k >= 20 || dx <= 0 || dx >= 125;
    });
  const current = pins.find((pin) => pin.place.name === selected);

  return (
    <section className="stage sea" aria-label="Mapa dos lugares da família">
      <svg ref={svg} className="canvas">
        <g transform={attribute}>
          <g className="land">{land.map((path, index) => <path key={index} d={path} vectorEffect="non-scaling-stroke" />)}</g>
          {visible.map((pin) => {
            const open = () => { onOpenPlace(); setSelected(pin.place.name); };
            return (
              <g key={pin.place.name} className="node pin" transform={`translate(${pin.x} ${pin.y}) scale(${1 / transform.k})`} aria-label={`${pin.place.name}, ${plural(pin.entries.length, 'registo', 'registos')}`} {...onActivate(open)}>
                <circle className="target" r={22} />
                <circle r={pin.radius} />
                <text className="count" y={5} textAnchor="middle" fontSize={13}>{pin.entries.length}</text>
                {showsName(pin) && <text className="name" x={pin.radius + 6} y={5} fontSize={15} fontWeight={600}>{pin.place.name.split(',')[0]}</text>}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="controls">
        {Object.keys(REGIONS).map((name) => (
          <button key={name} aria-pressed={name === region} onClick={() => { setRegion(name); setTransform(fit(REGIONS[name], [30, 20, 90, 20])); }}>{name}</button>
        ))}
        <button aria-label="Aproximar" onClick={() => zoomBy(1.6)}>+</button>
        <button aria-label="Afastar" onClick={() => zoomBy(1 / 1.6)}>−</button>
      </div>
      {current && (
        <SidePanel title={current.place.name} subtitle={plural(current.entries.length, 'registo', 'registos') + (current.place.approximate ? '. Posição aproximada no mapa' : '')} onClose={() => setSelected(undefined)}>
          <ol className="events">
            {current.entries.map(({ person, event, text }, index) => (
              <li key={index}><time>{formatDate(event) || 'sem data'}</time><span><PersonLink person={person} /><br />{text}</span></li>
            ))}
          </ol>
        </SidePanel>
      )}
    </section>
  );
}
