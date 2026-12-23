import type { ReactNode } from 'react';
import type { PersonFields } from '../lib/personForm';
import { useTree } from '../TreeContext';

type TextField = { [K in keyof PersonFields]-?: PersonFields[K] extends string ? K : never }[keyof PersonFields];

interface Props {
  fields: PersonFields;
  onChange: (fields: PersonFields) => void;
  nameRequired: boolean;
  /** Fields shown after the birth, such as the marriages. */
  children?: ReactNode;
}

/** Inputs shared by the forms that add and edit a person. */
export function PersonFieldset({ fields, onChange, nameRequired, children }: Props) {
  const { tree } = useTree();
  const set = (change: Partial<PersonFields>) => onChange({ ...fields, ...change });
  const input = (field: TextField, label: string, placeholder?: string) => (
    <label>
      {label}
      <input value={fields[field]} placeholder={placeholder} autoComplete="off" maxLength={300} list={field.endsWith('Place') ? 'known-places' : undefined} onChange={(event) => set({ [field]: event.target.value })} />
    </label>
  );

  return (
    <>
      <div className="pair">
        <label>
          Nome próprio
          <input required={nameRequired} autoFocus autoComplete="off" maxLength={200} value={fields.given} onChange={(event) => set({ given: event.target.value })} />
        </label>
        {input('surname', 'Apelidos')}
      </div>
      <fieldset>
        <legend>Sexo</legend>
        <div className="options">
          <label><input type="radio" name="sex" required checked={fields.sex === 'F'} onChange={() => set({ sex: 'F' })} />Feminino</label>
          <label><input type="radio" name="sex" required checked={fields.sex === 'M'} onChange={() => set({ sex: 'M' })} />Masculino</label>
        </div>
      </fieldset>
      <div className="pair">
        {input('birthDate', 'Data de nascimento', '5/8/2025, 2025 ou c. 1890')}
        {input('birthPlace', 'Lugar de nascimento')}
      </div>
      {children}
      <label className="check"><input type="checkbox" checked={fields.deceased} onChange={(event) => set({ deceased: event.target.checked })} />Já faleceu</label>
      {fields.deceased && (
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
          {fields.occupations.map((title, index) => (
            <label key={index}>
              Profissão
              <input value={title} autoComplete="off" maxLength={300} onChange={(event) => set({ occupations: fields.occupations.with(index, event.target.value) })} />
            </label>
          ))}
        </div>
        {input('altNames', 'Outros nomes', 'Separa com ponto e vírgula')}
        <label>
          Notas
          <textarea rows={4} maxLength={5000} value={fields.note} onChange={(event) => set({ note: event.target.value })} />
        </label>
      </details>
      <datalist id="known-places">{tree.data.places.map((place) => <option key={place.name} value={place.name} />)}</datalist>
    </>
  );
}
