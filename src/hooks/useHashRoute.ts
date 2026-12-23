import { useCallback, useSyncExternalStore } from 'react';

export const VIEWS = ['arvore', 'pessoas', 'tempo', 'lugares', 'historia', 'descobrir'] as const;
export type View = (typeof VIEWS)[number];

export interface Route {
  view: View;
  person?: string;
}

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

const parse = (hash: string): Route => {
  const [view, person] = hash.replace(/^#\/?/, '').split('/');
  return { view: VIEWS.find((name) => name === view) ?? 'arvore', person: person || undefined };
};

export const href = (view: View, person?: string): string => `#/${view}${person ? `/${person}` : ''}`;

/** Hash routes need no server rewrites, which suits GitHub Pages. Every person card has its own link. */
export function useHashRoute(): [Route, (view: View, person?: string) => void] {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const navigate = useCallback((view: View, person?: string) => {
    window.location.hash = href(view, person);
  }, []);
  return [parse(hash), navigate];
}
