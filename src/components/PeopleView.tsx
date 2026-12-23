import { useMemo, useState } from 'react';
import { fullName, lastName, lifeSpan, yearOf } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';
import { PersonLink } from './PersonLink';
import { Toggle } from './Toggle';

const FILTERS = [['all', 'Todos'], ['line', 'Linha direta'], ['dated', 'Com datas']] as const;
type Filter = (typeof FILTERS)[number][0];

export function PeopleView() {
  const { tree } = useTree();
  const [filter, setFilter] = useState<Filter>('all');
  const { people: everyone, families } = tree.data;

  const groups = useMemo(() => {
    const shown = everyone.filter(
      (person) => filter === 'all' || (filter === 'line' ? tree.isAncestorOfRoot(person) : person.birth?.date || person.death?.date),
    );
    const bySurname = new Map<string, Person[]>();
    for (const person of shown) bySurname.set(lastName(person), [...(bySurname.get(lastName(person)) ?? []), person]);
    const order = (person: Person) => Number(yearOf(person.birth) ?? 9999);
    for (const people of bySurname.values()) people.sort((a, b) => order(a) - order(b) || a.given.localeCompare(b.given, 'pt'));
    return [...bySurname].sort(([a, listA], [b, listB]) => listB.length - listA.length || a.localeCompare(b, 'pt'));
  }, [everyone, filter, tree]);

  return (
    <section className="page">
      <div className="page-inner">
        <h2>Pessoas</h2>
        <p className="lead">{everyone.length} pessoas em {families.length} famílias, agrupadas pelo último apelido.</p>
        <div className="chips"><Toggle options={FILTERS} value={filter} onChange={setFilter} /></div>
        {groups.map(([surname, people]) => (
          <div key={surname} className="surname">
            <h3>{surname}</h3>
            <ul>
              {people.map((person) => (
                <li key={person.id}><PersonLink person={person}>{fullName(person)} <small>{lifeSpan(person) || (!person.given && relationLabel(tree, person))}</small></PersonLink></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
