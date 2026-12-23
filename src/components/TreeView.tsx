import { useEffect, useMemo, useRef, useState } from 'react';
import { useElementSize } from '../hooks/useElementSize';
import { href } from '../hooks/useHashRoute';
import { usePanZoom } from '../hooks/usePanZoom';
import { fullName, plural } from '../lib/format';
import { layoutCards } from '../lib/layout/cards';
import { layoutFan } from '../lib/layout/fan';
import type { Direction } from '../lib/layout/traversal';
import { useTree } from '../TreeContext';
import { CardsChart } from './CardsChart';
import { FanChart } from './FanChart';
import { Toggle } from './Toggle';

const LIMITS = { min: 0.05, max: 6 };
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
  const [direction, setDirection] = useState<Direction>('ancestors');

  const person = tree.person(tree.has(center) ? center : tree.root.id);
  // People without known relatives in the chosen direction show the other one instead.
  const effective: Direction =
    direction === 'ancestors' && !tree.parents(person).length && tree.children(person).length ? 'descendants' : direction;
  const cards = useMemo(() => (style === 'cards' ? layoutCards(tree, person, effective) : undefined), [tree, person, effective, style]);
  const fan = useMemo(() => (style === 'fan' ? layoutFan(tree, person, effective) : undefined), [tree, person, effective, style]);
  const { people, generations } = (cards ?? fan)!;

  const fitAll = () => {
    if (!content.current) return { x: 0, y: 0, k: 1 };
    const small = window.innerWidth < 700;
    return fit(content.current.getBBox(), [small ? 90 : 34, 16, small ? 130 : 76, 16]);
  };

  // The first view keeps the names readable, anchored on the starting person.
  useEffect(() => {
    if (!size) return;
    const all = fitAll();
    const start = cards?.cards.find((card) => card.depth === 0);
    if (!start || all.k >= READABLE_ZOOM) {
      setTransform(all);
      return;
    }
    setTransform({ k: READABLE_ZOOM, x: window.innerWidth < 700 ? 14 : 28, y: svg.current!.clientHeight / 2 - start.y * READABLE_ZOOM });
  }, [cards, fan, size]);

  const changeDirection = (next: Direction) => {
    // The descendants of the root are few, so the view starts from an older ancestor.
    if (next === 'descendants' && person === tree.root && tree.has(tree.data.descendantsFrom)) onCenter(tree.data.descendantsFrom);
    setDirection(next);
  };

  const title = person.living && person === tree.root ? 'Antepassados' : `${effective === 'ancestors' ? 'Antepassados' : 'Descendentes'} de ${fullName(person)}`;

  return (
    <section className="stage" aria-label="Árvore genealógica">
      <div className="caption">
        <h2>{title}</h2>
        <p>{plural(people, 'pessoa', 'pessoas')} em {plural(generations, 'geração', 'gerações')}. Toca num nome para ver os pais, irmãos e filhos.</p>
        <p className="more">A árvore mostra só a linha direta. <a href={href('pessoas')}>Ver as {tree.data.people.length} pessoas</a></p>
      </div>
      <svg ref={svg} className="canvas">
        <g ref={content} transform={attribute}>
          {cards ? <CardsChart layout={cards} /> : <FanChart layout={fan!} person={person} />}
        </g>
      </svg>
      <div className="controls">
        <Toggle options={[['cards', 'Cartões'], ['fan', 'Leque']]} value={style} onChange={setStyle} />
        <Toggle options={[['ancestors', 'Antepassados'], ['descendants', 'Descendentes']]} value={effective} onChange={changeDirection} />
        <button onClick={() => { onCenter(tree.root.id); setDirection('ancestors'); }}>Voltar ao início</button>
        <button className="zoom" aria-label="Aproximar" onClick={() => zoomBy(1.4)}>+</button>
        <button className="zoom" aria-label="Afastar" onClick={() => zoomBy(1 / 1.4)}>−</button>
        <button onClick={() => setTransform(fitAll())}>Ajustar</button>
      </div>
    </section>
  );
}

