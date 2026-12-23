import { useMemo } from 'react';
import { useTree } from '../TreeContext';
import { PersonLink } from './PersonLink';
import { RichText } from './RichText';

const GENERATIONS = ['Pais', 'Avós', 'Bisavós', 'Trisavós', 'Tetravós', 'Pentavós', 'Hexavós', 'Heptavós', 'Octavós', 'Eneavós', 'Decavós'];

export function DiscoverView() {
  const { tree } = useTree();
  const generations = useMemo(() => {
    const distances = [...tree.rootAncestors.values()].map((path) => path.length - 1);
    return GENERATIONS.map((label, index) => ({
      label,
      known: distances.filter((distance) => distance === index + 1).length,
      total: 2 ** (index + 1),
    }));
  }, [tree]);

  return (
    <section className="page">
      <div className="page-inner">
        <h2>Por descobrir</h2>
        <p className="lead">Quantos antepassados se conhecem em cada geração, e onde procurar os que faltam.</p>
        {generations.map(({ label, known, total }) => (
          <div key={label} className="generation">
            <span>{label}</span>
            <i><b style={{ width: `${(known / total) * 100}%` }} /></i>
            <span>{known} de {total}</span>
          </div>
        ))}
        <h2 className="section">Por onde começar</h2>
        <div className="stack">
          {tree.data.leads.map((lead) => (
            <article key={lead.title} className="box"><h3>{lead.title}</h3><p><RichText text={lead.text} /></p></article>
          ))}
        </div>
        <h2 className="section">Dados a confirmar</h2>
        <div className="stack">
          {tree.data.checks.map((check) => (
            <article key={check.title} className="box">
              <h3>{check.title}</h3>
              <p>{check.text}</p>
              <p className="inline-links">{check.people.filter((id) => tree.has(id)).map((id) => <PersonLink key={id} person={tree.person(id)} />)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
