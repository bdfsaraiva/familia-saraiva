import { useState, type FormEvent } from 'react';
import { addPerson, FAILURE_TEXT, type Relation } from '../lib/database';
import { agree, fullName, lifeSpan } from '../lib/format';
import { fieldsFrom, findWrongDate, isWrongDate, toDetails, toEvent, wrongDateText } from '../lib/personForm';
import { useTree } from '../TreeContext';
import { PersonFieldset } from './PersonFieldset';
import { PersonResults } from './PersonResults';

const RELATIONS: [Relation, masculine: string, feminine: string][] = [
  ['child', 'Filho', 'Filha'],
  ['sibling', 'Irmão', 'Irmã'],
  ['partner', 'Companheiro', 'Companheira'],
  ['parent', 'Pai', 'Mãe'],
];
interface Props {
  pin: string;
  relative?: string;
  onClose: () => void;
  onAdded: (id: string) => Promise<void>;
}

export function AddPersonForm({ pin, relative: initialRelative, onClose, onAdded }: Props) {
  const { tree } = useTree();
  const [relativeId, setRelativeId] = useState(initialRelative);
  const [query, setQuery] = useState('');
  const [relation, setRelation] = useState<Relation>('child');
  const [family, setFamily] = useState<string>();
  const [fields, setFields] = useState(() => fieldsFrom());
  const [marriageDate, setMarriageDate] = useState('');
  const [marriagePlace, setMarriagePlace] = useState('');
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

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!fields.sex) return;
    const wrong = findWrongDate(fields) ?? (relation === 'partner' && isWrongDate(marriageDate) ? wrongDateText('casamento') : undefined);
    if (wrong) return setError(wrong);

    setError(undefined);
    setWorking(true);
    const result = await addPerson(pin, {
      relative: relativeId,
      relation,
      person: toDetails(fields, fields.sex),
      family: chosenFamily || undefined,
      marriage: relation === 'partner' ? toEvent(marriageDate, marriagePlace) : undefined,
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
              {fields.sex ? (fields.sex === 'F' ? feminine : masculine) : `${masculine} ou ${feminine.toLowerCase()}`}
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

      <PersonFieldset fields={fields} onChange={setFields} nameRequired>
        {relation === 'partner' && (
          <div className="pair">
            <label>Data de casamento<input value={marriageDate} autoComplete="off" onChange={(event) => setMarriageDate(event.target.value)} /></label>
            <label>Lugar de casamento<input value={marriagePlace} autoComplete="off" maxLength={300} list="known-places" onChange={(event) => setMarriagePlace(event.target.value)} /></label>
          </div>
        )}
      </PersonFieldset>

      {error && <p role="alert" className="note">{error}</p>}
      <div className="row">
        <button type="button" onClick={onClose}>Cancelar</button>
        <button className="primary" disabled={working}>{working ? 'A guardar…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
