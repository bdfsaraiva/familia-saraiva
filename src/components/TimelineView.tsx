import { useMemo, useState } from 'react';
import { formatDate, fullName } from '../lib/format';
import type { FamilyTree } from '../lib/tree';
import type { LifeEvent, Person } from '../lib/types';
import { useTree } from '../TreeContext';
import { PersonLink } from './PersonLink';
import { Toggle } from './Toggle';

interface Entry {
  event: LifeEvent;
  person?: Person;
  text: string;
}

const CONTEXT: Entry[] = [
  { event: { date: '1910-10-05' }, text: 'Implantação da República em Portugal' },
  { event: { date: '1911-04-01' }, text: 'O registo civil passa a ser obrigatório em Portugal' },
  { event: { date: '1961-02-04' }, text: 'Começa a guerra em Angola' },
  { event: { date: '1974-04-25' }, text: 'Revolução dos Cravos' },
  { event: { date: '1975-11-11' }, text: 'Independência de Angola' },
];
const FILTERS = [['all', 'Toda a família'], ['line', 'Linha direta']] as const;

const inPlace = (event: LifeEvent) => (event.place && event.place !== 'Portugal' ? ` em ${event.place}` : '');

function familyEntries(tree: FamilyTree): Entry[] {
  const entries: Entry[] = [];
  const add = (event: LifeEvent | undefined, person: Person, text: string) => {
    if (event?.date) entries.push({ event, person, text });
  };
  for (const person of tree.data.people) {
    if (person.birth) add(person.birth, person, `nasce${inPlace(person.birth)}`);
    if (person.death) add(person.death, person, `morre${inPlace(person.death)}`);
    person.occupations?.forEach((job) => add(job, person, job.title));
  }
  for (const { marriage, partners } of tree.data.families) {
    if (!marriage || partners.length < 2) continue;
    const [first, second] = partners.map((id) => tree.person(id));
    add(marriage, first, `casa com ${fullName(second)}${marriage.place ? ` em ${marriage.place.split(',')[0]}` : ''}`);
  }
  return entries;
}

export function TimelineView() {
  const { tree } = useTree();
  const [filter, setFilter] = useState<'all' | 'line'>('all');
  const entries = useMemo(() => familyEntries(tree), [tree]);
  const decades = useMemo(() => {
    const shown = entries.filter((entry) => filter === 'all' || tree.isAncestorOfRoot(entry.person!));
    const sorted = [...shown, ...CONTEXT].sort((a, b) => a.event.date!.localeCompare(b.event.date!));
    const groups = new Map<string, Entry[]>();
    for (const entry of sorted) {
      const decade = `${entry.event.date!.slice(0, 3)}0`;
      groups.set(decade, [...(groups.get(decade) ?? []), entry]);
    }
    return [...groups];
  }, [entries, filter, tree]);
  const firstYear = Math.min(...entries.map((entry) => Number(entry.event.date!.slice(0, 4))));

  return (
    <section className="page">
      <div className="page-inner">
        <h2>Linha do tempo</h2>
        <p className="lead">{entries.length} acontecimentos com data, desde {firstYear}. As linhas com fundo são contexto histórico.</p>
        <div className="chips"><Toggle options={FILTERS} value={filter} onChange={setFilter} /></div>
        {decades.map(([decade, list]) => (
          <div key={decade} className="decade">
            <h3>{decade}</h3>
            <ol>
              {list.map(({ event, person, text }, index) => (
                <li key={index} className={person ? undefined : 'context'}>
                  <time>{formatDate(event)}</time>
                  <span>{person && <PersonLink person={person} />} {text}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
