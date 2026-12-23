import { createContext, useContext } from 'react';
import type { FamilyTree } from './lib/tree';

export interface TreeContextValue {
  tree: FamilyTree;
  openPerson: (id: string) => void;
  /** Undefined when the site has no database to change. */
  editing?: { add: (relative?: string) => void; update: (id: string) => void; remove: (id: string) => void };
}

const TreeContext = createContext<TreeContextValue | null>(null);

export const TreeProvider = TreeContext.Provider;

export function useTree(): TreeContextValue {
  const value = useContext(TreeContext);
  if (!value) throw new Error('useTree must be used inside TreeProvider');
  return value;
}
