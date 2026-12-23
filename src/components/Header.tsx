import { href, type View } from '../hooks/useHashRoute';

const LINKS: [View, string][] = [
  ['arvore', 'Árvore'],
  ['pessoas', 'Pessoas'],
  ['tempo', 'Tempo'],
  ['lugares', 'Lugares'],
  ['historia', 'História'],
  ['descobrir', 'Por descobrir'],
];

interface Props {
  view: View;
  locked: boolean;
  onSearch: () => void;
  onUnlock: () => void;
  /** Undefined hides the button. */
  onAdd?: () => void;
}

export function Header({ view, locked, onSearch, onUnlock, onAdd }: Props) {
  return (
    <header className="top">
      <h1>Família Saraiva</h1>
      <nav aria-label="Vistas">
        {LINKS.map(([name, label]) => (
          <a key={name} href={href(name)} aria-current={name === view ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <div className="top-actions">
        {locked && <button onClick={onUnlock}>Versão da família</button>}
        {onAdd && <button onClick={onAdd}>Adicionar<span className="wide"> pessoas</span></button>}
        <button onClick={onSearch}>Procurar</button>
      </div>
    </header>
  );
}
