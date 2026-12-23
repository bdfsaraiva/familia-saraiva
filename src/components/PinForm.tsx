import { useState, type FormEvent } from 'react';
import { checkPin, FAILURE_TEXT, type Failure } from '../lib/database';

/** Asks for the PIN, which is checked by the database and never stored in the browser. */
export function PinForm({ onClose, onAccepted }: { onClose: () => void; onAccepted: (pin: string) => void }) {
  const [pin, setPin] = useState('');
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setWorking(true);
    const { status } = await checkPin(pin);
    if (status === 'ok') return onAccepted(pin);
    setFailure(status);
    setPin('');
    setWorking(false);
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>PIN</h2>
      <p>É preciso o PIN para alterar a árvore.</p>
      <input className="pin" type="password" inputMode="numeric" autoFocus autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))} aria-label="PIN" />
      {failure && <p role="alert" className="note">{FAILURE_TEXT[failure]}</p>}
      <div className="row">
        <button type="button" onClick={onClose}>Cancelar</button>
        <button className="primary" disabled={pin.length < 6 || working}>{working ? 'A verificar…' : 'Continuar'}</button>
      </div>
    </form>
  );
}
