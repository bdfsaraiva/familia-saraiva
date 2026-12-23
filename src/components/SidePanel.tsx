import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
}

export function SidePanel({ title, subtitle, onClose, children }: Props) {
  return (
    <aside className="panel" aria-label={title}>
      <button className="close" aria-label="Fechar" onClick={onClose}>×</button>
      <h2>{title}</h2>
      <p className="subtitle">{subtitle}</p>
      {children}
    </aside>
  );
}
