import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AddPersonForm } from './components/AddPersonForm';
import { Dialog } from './components/Dialog';
import { DiscoverView } from './components/DiscoverView';
import { EditPersonForm } from './components/EditPersonForm';
import { Header } from './components/Header';
import { PeopleView } from './components/PeopleView';
import { PersonPanel } from './components/PersonPanel';
import { PinForm } from './components/PinForm';
import { RemovePersonForm } from './components/RemovePersonForm';
import { SearchDialog } from './components/SearchDialog';
import { StoryView } from './components/StoryView';
import { TimelineView } from './components/TimelineView';
import { TreeView } from './components/TreeView';
import { UnlockDialog } from './components/UnlockDialog';
import { useHashRoute } from './hooks/useHashRoute';
import { fetchTree, hasDatabase } from './lib/database';
import { loadPublicTree } from './lib/data';
import { FamilyTree } from './lib/tree';
import type { TreeData } from './lib/types';
import { TreeProvider } from './TreeContext';

// The country outlines are heavy, so the map is only downloaded when it is opened.
const MapView = lazy(() => import('./components/MapView').then((module) => ({ default: module.MapView })));

/** Change to the tree in progress. It waits for the PIN once per visit. */
type Edit = { action: 'add'; relative?: string } | { action: 'update' | 'remove'; id: string };

const EDIT_LABELS = { add: 'Adicionar pessoa', update: 'Editar pessoa', remove: 'Apagar pessoa' };

export function App() {
  const [data, setData] = useState<TreeData>();
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<'search' | 'unlock'>();
  const [edit, setEdit] = useState<Edit>();
  const [pin, setPin] = useState<string>();
  const [route, navigate] = useHashRoute();
  const [center, setCenter] = useState<string>();

  const [outdated, setOutdated] = useState(false);
  const refresh = useCallback(async () => {
    setOutdated(false);
    try {
      const latest = await fetchTree();
      setData((current) => current && { ...current, ...latest });
    } catch (error) {
      console.error(error);
      setOutdated(true);
    }
  }, []);

  useEffect(() => {
    loadPublicTree().then(
      (published) => {
        setData(published);
        // The published file shows at once. The database, which also has the people added on the site, replaces it.
        if (hasDatabase) refresh();
      },
      () => setFailed(true),
    );
  }, [refresh]);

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
  const editing = useMemo(
    () =>
      hasDatabase
        ? {
            add: (relative?: string) => setEdit({ action: 'add', relative }),
            update: (id: string) => setEdit({ action: 'update', id }),
            remove: (id: string) => setEdit({ action: 'remove', id }),
          }
        : undefined,
    [],
  );
  const context = useMemo(() => tree && { tree, openPerson, editing }, [tree, openPerson, editing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialog || edit || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') closePanel();
      if (event.key === '/') {
        event.preventDefault();
        setDialog('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, edit, closePanel]);

  if (failed) return <p className="status">Não foi possível carregar a árvore. Recarrega a página.</p>;
  if (!tree || !context) return <p className="status">A carregar a árvore…</p>;

  const person = route.person && tree.has(route.person) ? tree.person(route.person) : undefined;
  const locked = tree.data.scope === 'public' && tree.data.hasPrivateData;

  return (
    <TreeProvider value={context}>
      <Header view={view} locked={locked} onSearch={() => setDialog('search')} onUnlock={() => setDialog('unlock')} onAdd={editing && (() => editing.add())} />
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
      {outdated && (
        <div className="outdated" role="alert">
          Não foi possível ler as alterações mais recentes. Podem faltar pessoas.
          <button onClick={refresh}>Tentar outra vez</button>
        </div>
      )}
      {edit && (
        <Dialog label={EDIT_LABELS[edit.action]} onClose={() => setEdit(undefined)}>
          {!pin && <PinForm onClose={() => setEdit(undefined)} onAccepted={setPin} />}
          {pin && edit.action === 'add' && (
            <AddPersonForm
              pin={pin}
              relative={edit.relative}
              onClose={() => setEdit(undefined)}
              onAdded={async (id) => {
                // The person is already saved at this point, even if reading the tree again fails.
                await refresh();
                setEdit(undefined);
                openPerson(id);
              }}
            />
          )}
          {pin && edit.action === 'update' && tree.has(edit.id) && (
            <EditPersonForm
              pin={pin}
              person={tree.person(edit.id)}
              onClose={() => setEdit(undefined)}
              onSaved={async () => {
                await refresh();
                setEdit(undefined);
              }}
            />
          )}
          {pin && edit.action === 'remove' && tree.has(edit.id) && (
            <RemovePersonForm
              pin={pin}
              person={tree.person(edit.id)}
              onClose={() => setEdit(undefined)}
              onRemoved={async () => {
                closePanel();
                setEdit(undefined);
                await refresh();
              }}
            />
          )}
        </Dialog>
      )}
    </TreeProvider>
  );
}
