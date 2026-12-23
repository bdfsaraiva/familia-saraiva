import { fullName, lifeSpan } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { searchPeople } from '../lib/search';
import { useTree } from '../TreeContext';

interface Props {
  query: string;
  limit: number;
  onPick: (id: string) => void;
}

export function PersonResults({ query, limit, onPick }: Props) {
  const { tree } = useTree();
  const results = searchPeople(tree, query, limit);
  if (!results.length) return <p>Ninguém com esse nome, ano ou lugar.</p>;
  return (
    <ul className="results">
      {results.map((person) => (
        <li key={person.id}>
          <button type="button" onClick={() => onPick(person.id)}>
            {fullName(person)}
            <small>{[relationLabel(tree, person), lifeSpan(person)].filter(Boolean).join(' · ')}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
