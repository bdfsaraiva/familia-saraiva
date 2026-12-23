import { useState } from 'react';
import { FAILURE_TEXT, removePerson } from '../lib/database';
import { fullName } from '../lib/format';
import type { Person } from '../lib/types';

interface Props {
  pin: string;
  person: Person;
  onClose: () => void;
  onRemoved: () => Promise<void>;
}

export function RemovePersonForm({ pin, person, onClose, onRemoved }: Props) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();

  const remove = async () => {
    setWorking(true);
    const { status } = await removePerson(pin, person.id);
    if (status === 'ok') return onRemoved();
    setError(FAILURE_TEXT[status]);
    setWorking(false);
  };

  return (
    <div className="form">
      <h2>Apagar {fullName(person)}?</h2>
      <p>A ficha desaparece da árvore e não pode ser recuperada.</p>
      {error && <p role="alert" className="note">{error}</p>}
      <div className="row">
        <button type="button" onClick={onClose}>Cancelar</button>
        <button className="primary" disabled={working} onClick={remove}>{working ? 'A apagar…' : 'Apagar'}</button>
      </div>
    </div>
  );
}
