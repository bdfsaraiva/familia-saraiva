import { useState, type FormEvent } from 'react';
import { addPerson, FAILURE_TEXT, type NewPerson, type Relation } from '../lib/database';
import { parseDateInput } from '../lib/dateInput';
import { agree, fullName, lifeSpan } from '../lib/format';
import type { LifeEvent, Sex } from '../lib/types';
import { useTree } from '../TreeContext';
import { PersonResults } from './PersonResults';

const RELATIONS: [Relation, masculine: string, feminine: string][] = [
  ['child', 'Filho', 'Filha'],
  ['sibling', 'Irmão', 'Irmã'],
  ['partner', 'Companheiro', 'Companheira'],
  ['parent', 'Pai', 'Mãe'],
];
const DATE_FIELDS = { birthDate: 'nascimento', baptismDate: 'batismo', deathDate: 'morte', marriageDate: 'casamento' };
const EMPTY = {
  given: '', surname: '', marriedName: '', occupation: '', note: '',
  birthDate: '', birthPlace: '', baptismDate: '', baptismPlace: '',
  deathDate: '', deathPlace: '', cause: '', burialPlace: '',
  marriageDate: '', marriagePlace: '',
};
type Field = keyof typeof EMPTY;

interface Props {
  pin: string;
  relative?: string;
  onClose: () => void;
  onAdded: (id: string) => Promise<void>;
}

/** Event built from a date and a place, or undefined when both are blank. */
function toEvent(date: string, place: string): LifeEvent | undefined {
  const event = { ...parseDateInput(date), ...(place.trim() && { place: place.trim() }) };
  return Object.keys(event).length ? event : undefined;
}

export function AddPersonForm({ pin, relative: initialRelative, onClose, onAdded }: Props) {
  const { tree } = useTree();
  const [relativeId, setRelativeId] = useState(initialRelative);
  const [query, setQuery] = useState('');
  const [relation, setRelation] = useState<Relation>('child');
  const [family, setFamily] = useState<string>();
  const [sex, setSex] = useState<Sex>();
  const [deceased, setDeceased] = useState(false);
  const [fields, setFields] = useState(EMPTY);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();

  if (!relativeId) {
    return (
      <div className="form">
        <h2>Adicionar pessoa</h2>
        <p>Escolhe alguém da árvore que seja familiar direto da pessoa nova.</p>
        <input type="search" autoFocus autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, apelido, ano ou lugar" aria-label="Procurar familiar" />
        <PersonResults query={query} limit={20} onPick={setRelativeId} />
        <div className="row"><button type="button" onClick={onClose}>Cancelar</button></div>
      </div>
    );
  }

  const relative = tree.person(relativeId);
  const names = (ids: string[]) => ids.map((id) => fullName(tree.person(id))).join(', ');
  const couples = tree.families(relative);
  const incomplete = couples.filter((couple) => couple.partners.length === 1 && couple.children.length);
  // A child goes to the first known couple unless another one is chosen. A partner is never assumed to be a parent.
  const chosenFamily = family ?? (relation === 'child' ? couples[0]?.id : undefined) ?? '';
  const hasBothParents = tree.parents(relative).length >= 2;

  const input = (field: Field, label: string, placeholder?: string) => (
    <label>
      {label}
      <input value={fields[field]} placeholder={placeholder} autoComplete="off" maxLength={200} list={field.endsWith('Place') ? 'known-places' : undefined} onChange={(event) => setFields({ ...fields, [field]: event.target.value })} />
    </label>
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!sex) return;
    const wrongDate = (Object.keys(DATE_FIELDS) as (keyof typeof DATE_FIELDS)[]).find((field) => fields[field].trim() && !parseDateInput(fields[field]));
    if (wrongDate) return setError(`A data de ${DATE_FIELDS[wrongDate]} não é válida. Escreve, por exemplo, 5/8/2025, 8/2025 ou 2025.`);

    const person: NewPerson = { given: fields.given.trim(), surname: fields.surname.trim(), sex };
    if (fields.marriedName.trim()) person.marriedName = fields.marriedName.trim();
    if (fields.note.trim()) person.note = fields.note.trim();
    if (fields.occupation.trim()) person.occupation = { title: fields.occupation.trim() };
    person.birth = toEvent(fields.birthDate, fields.birthPlace);
    person.baptism = toEvent(fields.baptismDate, fields.baptismPlace);
    if (deceased) {
      person.death = { ...toEvent(fields.deathDate, fields.deathPlace), ...(fields.cause.trim() && { cause: fields.cause.trim() }) };
      person.burial = toEvent('', fields.burialPlace);
    }

    setError(undefined);
    setWorking(true);
    const result = await addPerson(pin, {
      relative: relativeId,
      relation,
      person,
      family: chosenFamily || undefined,
      marriage: relation === 'partner' ? toEvent(fields.marriageDate, fields.marriagePlace) : undefined,
    });
    if (result.status === 'ok') return onAdded(result.id);
    setError(FAILURE_TEXT[result.status]);
    setWorking(false);
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>Adicionar pessoa</h2>
      <p>
        Familiar de <b>{fullName(relative)}</b>{lifeSpan(relative) && ` (${lifeSpan(relative)})`}.{' '}
        <button type="button" className="link" onClick={() => { setRelativeId(undefined); setFamily(undefined); }}>Mudar</button>
      </p>

      <fieldset>
        <legend>A pessoa nova é</legend>
        <div className="options">
          {RELATIONS.map(([value, masculine, feminine]) => (
            <label key={value}>
              <input type="radio" name="relation" checked={relation === value} disabled={value === 'parent' && hasBothParents} onChange={() => { setRelation(value); setFamily(undefined); }} />
              {sex ? (sex === 'F' ? feminine : masculine) : `${masculine} ou ${feminine.toLowerCase()}`}
            </label>
          ))}
        </div>
        {hasBothParents && <p className="hint">{fullName(relative)} já tem o pai e a mãe na árvore.</p>}
      </fieldset>

      {relation === 'child' && couples.length > 0 && (
        <label>
          {agree(relative, 'Com que mãe', 'Com que pai')}
          <select value={chosenFamily} onChange={(event) => setFamily(event.target.value)}>
            {couples.map((couple) => {
              const partners = couple.partners.filter((id) => id !== relative.id);
              return <option key={couple.id} value={couple.id}>{partners.length ? names(partners) : `Por indicar (irmão de ${names(couple.children)})`}</option>;
            })}
            <option value="">Outra pessoa, ou não sei</option>
          </select>
        </label>
      )}
      {relation === 'partner' && incomplete.length > 0 && (
        <label>
          Tem filhos já na árvore?
          <select value={chosenFamily} onChange={(event) => setFamily(event.target.value)}>
            <option value="">Não</option>
            {incomplete.map((couple) => <option key={couple.id} value={couple.id}>Sim: {names(couple.children)}</option>)}
          </select>
        </label>
      )}

      <div className="pair">
        <label>
          Nome próprio
          <input required autoFocus autoComplete="off" maxLength={200} value={fields.given} onChange={(event) => setFields({ ...fields, given: event.target.value })} />
        </label>
        {input('surname', 'Apelidos')}
      </div>
      <fieldset>
        <legend>Sexo</legend>
        <div className="options">
          <label><input type="radio" name="sex" required checked={sex === 'F'} onChange={() => setSex('F')} />Feminino</label>
          <label><input type="radio" name="sex" required checked={sex === 'M'} onChange={() => setSex('M')} />Masculino</label>
        </div>
      </fieldset>
      <div className="pair">
        {input('birthDate', 'Data de nascimento', '5/8/2025, 2025 ou c. 1890')}
        {input('birthPlace', 'Lugar de nascimento')}
      </div>
      {relation === 'partner' && (
        <div className="pair">
          {input('marriageDate', 'Data de casamento')}
          {input('marriagePlace', 'Lugar de casamento')}
        </div>
      )}
      <label className="check"><input type="checkbox" checked={deceased} onChange={(event) => setDeceased(event.target.checked)} />Já faleceu</label>
      {deceased && (
        <>
          <div className="pair">
            {input('deathDate', 'Data da morte')}
            {input('deathPlace', 'Lugar da morte')}
          </div>
          <div className="pair">
            {input('cause', 'Causa da morte')}
            {input('burialPlace', 'Sepultura')}
          </div>
        </>
      )}
      <details>
        <summary>Mais campos</summary>
        <div className="pair">
          {input('baptismDate', 'Data de batismo')}
          {input('baptismPlace', 'Lugar de batismo')}
        </div>
        <div className="pair">
          {input('marriedName', 'Nome de casada ou casado')}
          {input('occupation', 'Profissão')}
        </div>
        <label>
          Notas
          <textarea rows={3} maxLength={3000} value={fields.note} onChange={(event) => setFields({ ...fields, note: event.target.value })} />
        </label>
      </details>
      <datalist id="known-places">{tree.data.places.map((place) => <option key={place.name} value={place.name} />)}</datalist>

      {error && <p role="alert" className="note">{error}</p>}
      <div className="row">
        <button type="button" onClick={onClose}>Cancelar</button>
        <button className="primary" disabled={working}>{working ? 'A guardar…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
