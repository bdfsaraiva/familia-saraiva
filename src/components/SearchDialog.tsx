import { useState } from 'react';
import { useTree } from '../TreeContext';
import { Dialog } from './Dialog';
import { PersonResults } from './PersonResults';

const MAX_RESULTS = 30;

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const { openPerson } = useTree();
  const [query, setQuery] = useState('');
  return (
    <Dialog label="Procurar pessoa" onClose={onClose}>
      <input type="search" autoFocus autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, apelido, ano ou lugar" aria-label="Procurar" />
      <PersonResults query={query} limit={MAX_RESULTS} onPick={openPerson} />
    </Dialog>
  );
}
