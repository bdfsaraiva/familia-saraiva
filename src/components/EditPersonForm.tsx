import { useState, type FormEvent } from 'react';
import { FAILURE_TEXT, updatePerson } from '../lib/database';
import { formatDateInput } from '../lib/dateInput';
import { fullName } from '../lib/format';
import { fieldsFrom, findWrongDate, isWrongDate, toDetails, toEvent, wrongDateText } from '../lib/personForm';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';
import { PersonFieldset } from './PersonFieldset';

interface Props {
  pin: string;
  person: Person;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditPersonForm({ pin, person, onClose, onSaved }: Props) {
  const { tree } = useTree();
  const [fields, setFields] = useState(() => fieldsFrom(person));
  const [marriages, setMarriages] = useState(() =>
    tree.families(person).filter((family) => family.partners.length > 1).map((family) => ({
      family,
      partner: tree.person(family.partners.find((id) => id !== person.id)!),
      date: formatDateInput(family.marriage),
      place: family.marriage?.place ?? '',
      changed: false,
    })),
  );
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();

  const setMarriage = (index: number, change: { date?: string; place?: string }) =>
    setMarriages(marriages.with(index, { ...marriages[index], ...change, changed: true }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!fields.sex) return;
    const wrong = findWrongDate(fields) ?? (marriages.some(({ date }) => isWrongDate(date)) ? wrongDateText('casamento') : undefined);
    if (wrong) return setError(wrong);
    setError(undefined);
    setWorking(true);
    const changed = marriages.filter((marriage) => marriage.changed);
    const { status } = await updatePerson(
      pin,
      person.id,
      toDetails(fields, fields.sex, person),
      Object.fromEntries(changed.map(({ family, date, place }) => [family.id, toEvent(date, place, family.marriage) ?? {}])),
    );
    if (status === 'ok') return onSaved();
    setError(FAILURE_TEXT[status]);
    setWorking(false);
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>Editar {fullName(person)}</h2>
      <PersonFieldset fields={fields} onChange={setFields} nameRequired={Boolean(person.given)}>
        {marriages.map(({ family, partner, date, place }, index) => (
          <fieldset key={family.id}>
            <legend>Casamento com {fullName(partner)}</legend>
            <div className="pair">
              <label>Data<input value={date} autoComplete="off" onChange={(event) => setMarriage(index, { date: event.target.value })} /></label>
              <label>Lugar<input value={place} autoComplete="off" maxLength={300} list="known-places" onChange={(event) => setMarriage(index, { place: event.target.value })} /></label>
            </div>
          </fieldset>
        ))}
      </PersonFieldset>
      {error && <p role="alert" className="note">{error}</p>}
      <div className="row">
        <button type="button" onClick={onClose}>Cancelar</button>
        <button className="primary" disabled={working}>{working ? 'A guardar…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
