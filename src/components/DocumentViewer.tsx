import { useState } from 'react';
import { pageImage, pageUrl, type ScannedDocument } from '../lib/documents';
import { Dialog } from './Dialog';

interface Props {
  document: ScannedDocument;
  onClose: () => void;
}

export function DocumentViewer({ document, onClose }: Props) {
  const [index, setIndex] = useState(document.main);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const file = document.pages[index];
  const show = (next: number) => {
    setIndex(next);
    setFailed(false);
  };

  return (
    // The person panel also closes with Escape, so the keys pressed here must not reach it.
    <div className="viewer" onKeyDown={(event) => event.stopPropagation()}>
      <Dialog label={document.title} onClose={onClose}>
        <header>
          <h2>{document.title}</h2>
          <button className="close" aria-label="Fechar" onClick={onClose}>×</button>
        </header>
        <div className="controls">
          <button disabled={index === 0} onClick={() => show(index - 1)}>Página anterior</button>
          <button disabled={index === document.pages.length - 1} onClick={() => show(index + 1)}>Página seguinte</button>
          <button aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>Ampliar</button>
          <a href={pageUrl(document, file)} target="_blank" rel="noreferrer">Abrir no Digitarq</a>
        </div>
        {failed ? (
          <p>Não foi possível mostrar esta página. O Digitarq pode estar em baixo.</p>
        ) : (
          <div className="sheet" tabIndex={0} role="group" aria-label="Página digitalizada">
            <img
              key={file}
              className={zoomed ? 'zoomed' : undefined}
              src={pageImage(file)}
              alt={`Página digitalizada: ${document.title}`}
              referrerPolicy="no-referrer"
              onClick={() => setZoomed(!zoomed)}
              onError={() => setFailed(true)}
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}
