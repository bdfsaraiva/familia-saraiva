import { useEffect, useMemo, useRef, useState } from 'react';
import { useElementSize } from '../hooks/useElementSize';
import { usePanZoom } from '../hooks/usePanZoom';
import { fullName, plural } from '../lib/format';
import { layoutCards } from '../lib/layout/cards';
import { layoutEveryone } from '../lib/layout/everyone';
import { layoutFan } from '../lib/layout/fan';
import type { Direction } from '../lib/layout/traversal';
import { useTree } from '../TreeContext';
import { CardsChart } from './CardsChart';
import { EveryoneChart } from './EveryoneChart';
import { FanChart } from './FanChart';
import { Toggle } from './Toggle';

type Scope = 'everyone' | Direction;

const LIMITS = { min: 0.02, max: 6 };
const READABLE_ZOOM = 0.8;

interface Props {
  center: string;
  onCenter: (id: string) => void;
}

export function TreeView({ center, onCenter }: Props) {
  const { tree } = useTree();
  const svg = useRef<SVGSVGElement>(null);
  const content = useRef<SVGGElement>(null);
  const size = useElementSize(svg);
  const { attribute, setTransform, zoomBy, fit } = usePanZoom(svg, LIMITS);
  const [style, setStyle] = useState<'cards' | 'fan'>('cards');
  const [scope, setScope] = useState<Scope>('everyone');

  const person = tree.person(tree.has(center) ? center : tree.root.id);
  // People without known relatives in the chosen direction show the other one instead.
  const effective: Scope =
    scope === 'ancestors' && !tree.parents(person).length && tree.children(person).length ? 'descendants' : scope;
  const everyone = useMemo(() => (effective === 'everyone' ? layoutEveryone(tree) : undefined), [tree, effective]);
  const cards = useMemo(() => (effective !== 'everyone' && style === 'cards' ? layoutCards(tree, person, effective) : undefined), [tree, person, effective, style]);
  const fan = useMemo(() => (effective !== 'everyone' && style === 'fan' ? layoutFan(tree, person, effective) : undefined), [tree, person, effective, style]);
  const { people, generations } = (everyone ?? cards ?? fan)!;

  const fitAll = () => {
    if (!content.current) return { x: 0, y: 0, k: 1 };
    const small = window.innerWidth < 700;
    return fit(content.current.getBBox(), [small ? 90 : 34, 16, small ? 130 : 76, 16]);
  };

  // The first view keeps the names readable, anchored on the starting person.
  useEffect(() => {
    if (!size) return;
    const all = fitAll();
    const start = everyone?.cards.find((card) => card.person === person) ?? cards?.cards.find((card) => card.depth === 0);
    if (!start || all.k >= READABLE_ZOOM) {
      setTransform(all);
      return;
    }
    const margin = window.innerWidth < 700 ? 14 : 28;
    // In the whole family the descendants are on the left, so the person is not placed at the edge.
    const left = everyone ? Math.max(margin, svg.current!.clientWidth * 0.3) - start.x * READABLE_ZOOM : margin;
    setTransform({ k: READABLE_ZOOM, x: left, y: svg.current!.clientHeight / 2 - start.y * READABLE_ZOOM });
  }, [everyone, cards, fan, size, person]);

  const changeScope = (next: Scope) => {
    // The descendants of the root are few, so the view starts from an older ancestor.
    if (next === 'descendants' && person === tree.root && tree.has(tree.data.descendantsFrom)) onCenter(tree.data.descendantsFrom);
    setScope(next);
  };

  const title = effective === 'everyone' ? 'Toda a família' : person.living && person === tree.root ? 'Antepassados' : `${effective === 'ancestors' ? 'Antepassados' : 'Descendentes'} de ${fullName(person)}`;

  return (
    <section className="stage" aria-label="Árvore genealógica">
      <div className="caption">
        <h2>{title}</h2>
        <p>{plural(people, 'pessoa', 'pessoas')} em {plural(generations, 'geração', 'gerações')}. Toca num nome para abrir a ficha.</p>
      </div>
      <svg ref={svg} className="canvas">
        <g ref={content} transform={attribute}>
          {everyone && <EveryoneChart layout={everyone} person={person} />}
          {cards && <CardsChart layout={cards} />}
          {fan && <FanChart layout={fan} person={person} />}
        </g>
      </svg>
      <div className="controls">
        <Toggle options={[['everyone', 'Todos'], ['ancestors', 'Antepassados'], ['descendants', 'Descendentes']]} value={effective} onChange={changeScope} />
        {effective !== 'everyone' && <Toggle options={[['cards', 'Cartões'], ['fan', 'Leque']]} value={style} onChange={setStyle} />}
        <button onClick={() => { onCenter(tree.root.id); setScope('everyone'); }}>Voltar ao início</button>
        <button className="zoom" aria-label="Aproximar" onClick={() => zoomBy(1.4)}>+</button>
        <button className="zoom" aria-label="Afastar" onClick={() => zoomBy(1 / 1.4)}>−</button>
        <button onClick={() => setTransform(fitAll())}>Ajustar</button>
      </div>
    </section>
  );
}

