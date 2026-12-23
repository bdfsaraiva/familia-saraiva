import type { ReactNode } from 'react';
import { fullName } from '../lib/format';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';

export function PersonLink({ person, children }: { person: Person; children?: ReactNode }) {
  const { openPerson } = useTree();
  return (
    <button className="link" onClick={() => openPerson(person.id)}>
      {children ?? fullName(person)}
    </button>
  );
}
