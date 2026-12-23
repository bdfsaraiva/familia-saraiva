import { useMemo, useState } from 'react';
import { fullName, lifeSpan, normalize } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { useTree } from '../TreeContext';
import { Dialog } from './Dialog';

const MAX_RESULTS = 30;

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const { tree, openPerson } = useTree();
  const [query, setQuery] = useState('');
  const index = useMemo(
    () =>
      tree.data.people
        .filter((person) => person.given)
        .map((person) => ({
          person,
          text: normalize(
            [fullName(person), person.marriedName, ...(person.altNames ?? []), person.birth?.date, person.death?.date, person.birth?.place, person.death?.place].join(' '),
          ),
        })),
    [tree],
  );
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const results = index
    .filter(({ person, text }) => (words.length ? words.every((word) => text.includes(word)) : tree.isAncestorOfRoot(person)))
    .slice(0, MAX_RESULTS);

  return (
    <Dialog label="Procurar pessoa" onClose={onClose}>
      <input type="search" autoFocus autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, apelido, ano ou lugar" aria-label="Procurar" />
      <ul className="results">
        {results.map(({ person }) => (
          <li key={person.id}>
            <button onClick={() => openPerson(person.id)}>
              {fullName(person)}
              <small>{[relationLabel(tree, person), lifeSpan(person)].filter(Boolean).join(' · ')}</small>
            </button>
          </li>
        ))}
      </ul>
      {!results.length && <p>Ninguém com esse nome, ano ou lugar.</p>}
    </Dialog>
  );
}
