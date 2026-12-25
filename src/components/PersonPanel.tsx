import { toDocument } from '../lib/documents';
import { lifeEvents, missingFacts } from '../lib/events';
import { formatDate, fullName, lifeSpan } from '../lib/format';
import { relationLabel } from '../lib/kinship';
import { href } from '../hooks/useHashRoute';
import type { Person } from '../lib/types';
import { useTree } from '../TreeContext';
import { CloseFamilyTree } from './CloseFamilyTree';
import { DocumentList } from './DocumentList';
import { PersonLink } from './PersonLink';
import { SidePanel } from './SidePanel';

interface Props {
  person: Person;
  onClose: () => void;
  onCenter: (id: string) => void;
}

const ORIGIN = {
  family: 'Informação guardada pela família. Sem documento associado.',
  matched: 'Correspondência com outra árvore no MyHeritage. Sem documento original associado.',
};

export function PersonPanel({ person, onClose, onCenter }: Props) {
  const { tree, editing } = useTree();
  const events = lifeEvents(tree, person);
  const partners = tree.partners(person);
  const missing = tree.isAncestorOfRoot(person) ? missingFacts(tree, person) : [];
  const checks = tree.data.checks.filter((check) => check.people.includes(person.id));
  const span = lifeSpan(person);
  const documents = (person.sources ?? []).map(toDocument).filter((document) => document !== undefined);
  const otherSources = (person.sources ?? []).filter((source) => !toDocument(source));

  return (
    <SidePanel key={person.id} title={fullName(person)} subtitle={[relationLabel(tree, person), span].filter(Boolean).join(' · ')} onClose={onClose}>
      <div className="actions">
        <button className="primary" onClick={() => onCenter(person.id)}>Centrar a árvore aqui</button>
        {editing && <button onClick={() => editing.add(person.id)}>Adicionar familiar</button>}
        {editing && <button onClick={() => editing.update(person.id)}>Editar</button>}
        {editing && person.added && <button onClick={() => editing.remove(person.id)}>Apagar</button>}
      </div>

      <h3>Pais, irmãos e filhos</h3>
      <CloseFamilyTree person={person} />
      {partners.length > 0 && (
        <dl className="pairs">
          <dt>Com</dt>
          <dd>
            {partners.map((partner) => (
              <PersonLink key={partner.id} person={partner}>
                {fullName(partner)} {lifeSpan(partner) && `(${lifeSpan(partner)})`}
              </PersonLink>
            ))}
          </dd>
        </dl>
      )}

      {person.living && <p className="note">Os dados das pessoas vivas só aparecem na versão da família.</p>}
      {checks.map((check) => (
        <p key={check.title} className="note"><b>{check.title}.</b> {check.text}</p>
      ))}

      <h3>Vida</h3>
      {events.length === 0 && <p>Ainda não há datas nem lugares conhecidos.</p>}
      {events.length > 0 && (
        <>
          <ol className="events">
            {events.map(({ event, text }, index) => (
              <li key={index}><time>{formatDate(event) || 'sem data'}</time><span>{text}</span></li>
            ))}
          </ol>
        </>
      )}
      {person.note && <p className="note">{person.note}</p>}
      {person.altNames && <p className="hint">Também aparece como {person.altNames.join(', ')}.</p>}

      {missing.length > 0 && (
        <>
          <h3>Por descobrir</h3>
          <p>{missing.join(' ')} <a href={href('descobrir')}>Ver por onde começar</a></p>
        </>
      )}

      {documents.length > 0 && (
        <>
          <h3>{documents.length > 1 ? 'Documentos' : 'Documento'}</h3>
          <DocumentList key={person.id} documents={documents} />
        </>
      )}

      {!person.living && (otherSources.length > 0 || documents.length === 0) && (
        <>
          <h3>{documents.length > 0 ? 'Outras fontes' : otherSources.length > 1 ? 'Fontes' : 'Fonte'}</h3>
          {otherSources.length > 0 ? (
            <ul className="sources">
              {otherSources.map((source) => (
                <li key={source.title + (source.url ?? '')}>
                  {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> : source.title}
                </li>
              ))}
            </ul>
          ) : (
            <p>{ORIGIN[person.origin ?? 'family']}</p>
          )}
        </>
      )}
    </SidePanel>
  );
}
