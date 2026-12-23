import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { DiscoverView } from './components/DiscoverView';
import { Header } from './components/Header';
import { PeopleView } from './components/PeopleView';
import { PersonPanel } from './components/PersonPanel';
import { SearchDialog } from './components/SearchDialog';
import { StoryView } from './components/StoryView';
import { TimelineView } from './components/TimelineView';
import { TreeView } from './components/TreeView';
import { UnlockDialog } from './components/UnlockDialog';
import { useHashRoute } from './hooks/useHashRoute';
import { loadPublicTree } from './lib/data';
import { FamilyTree } from './lib/tree';
import type { TreeData } from './lib/types';
import { TreeProvider } from './TreeContext';

// The country outlines are heavy, so the map is only downloaded when it is opened.
const MapView = lazy(() => import('./components/MapView').then((module) => ({ default: module.MapView })));

export function App() {
  const [data, setData] = useState<TreeData>();
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<'search' | 'unlock'>();
  const [route, navigate] = useHashRoute();
  const [center, setCenter] = useState<string>();

  useEffect(() => {
    loadPublicTree().then(setData, () => setFailed(true));
  }, []);

  const tree = useMemo(() => data && new FamilyTree(data), [data]);
  const { view } = route;
  const closePanel = useCallback(() => navigate(view), [navigate, view]);
  const openPerson = useCallback(
    (id: string) => {
      setDialog(undefined);
      navigate(view, id);
    },
    [navigate, view],
  );
  const context = useMemo(() => tree && { tree, openPerson }, [tree, openPerson]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialog || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') closePanel();
      if (event.key === '/') {
        event.preventDefault();
        setDialog('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, closePanel]);

  if (failed) return <p className="status">Não foi possível carregar a árvore. Recarrega a página.</p>;
  if (!tree || !context) return <p className="status">A carregar a árvore…</p>;

  const person = route.person && tree.has(route.person) ? tree.person(route.person) : undefined;
  const locked = tree.data.scope === 'public' && tree.data.hasPrivateData;

  return (
    <TreeProvider value={context}>
      <Header view={view} locked={locked} onSearch={() => setDialog('search')} onUnlock={() => setDialog('unlock')} />
      <main>
        {view === 'arvore' && <TreeView center={center ?? tree.root.id} onCenter={setCenter} />}
        {view === 'pessoas' && <PeopleView />}
        {view === 'tempo' && <TimelineView />}
        {view === 'lugares' && (
          <Suspense fallback={<p className="status">A carregar o mapa…</p>}>
            <MapView onOpenPlace={closePanel} />
          </Suspense>
        )}
        {view === 'historia' && <StoryView />}
        {view === 'descobrir' && <DiscoverView />}
        {person && (
          <PersonPanel
            person={person}
            onClose={closePanel}
            onCenter={(id) => {
              setCenter(id);
              navigate('arvore', window.innerWidth > 640 ? id : undefined);
            }}
          />
        )}
      </main>
      {dialog === 'search' && <SearchDialog onClose={() => setDialog(undefined)} />}
      {dialog === 'unlock' && (
        <UnlockDialog
          onClose={() => setDialog(undefined)}
          onUnlock={(family) => {
            setData(family);
            setDialog(undefined);
          }}
        />
      )}
    </TreeProvider>
  );
}
