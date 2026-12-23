import { useState, type FormEvent } from 'react';
import { unlockFamilyTree } from '../lib/data';
import type { TreeData } from '../lib/types';
import { Dialog } from './Dialog';

interface Props {
  onClose: () => void;
  onUnlock: (data: TreeData) => void;
}

export function UnlockDialog({ onClose, onUnlock }: Props) {
  const [passphrase, setPassphrase] = useState('');
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState('working');
    try {
      onUnlock(await unlockFamilyTree(passphrase));
    } catch {
      setState('failed');
    }
  };

  return (
    <Dialog label="Versão da família" onClose={onClose}>
      <form className="unlock" onSubmit={submit}>
        <h2>Versão da família</h2>
        <p>Mostra também as pessoas vivas. Os dados são decifrados neste browser e desaparecem quando fechas a página.</p>
        <input type="password" autoFocus autoComplete="current-password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} aria-label="Frase-passe" placeholder="Frase-passe" />
        {state === 'failed' && <p role="alert" className="note">Não abriu. Confirma a frase-passe e tenta outra vez.</p>}
        <div className="row">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!passphrase || state === 'working'}>{state === 'working' ? 'A abrir…' : 'Abrir'}</button>
        </div>
      </form>
    </Dialog>
  );
}
