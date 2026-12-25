import { useState } from 'react';
import { pageImage, type ScannedDocument } from '../lib/documents';
import { DocumentViewer } from './DocumentViewer';

export function DocumentList({ documents }: { documents: ScannedDocument[] }) {
  const [open, setOpen] = useState<ScannedDocument>();
  return (
    <>
      <ul className="documents">
        {documents.map((document) => (
          <li key={document.title + document.url}>
            <button onClick={() => setOpen(document)}>
              <img src={pageImage(document.pages[document.main])} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <span>{document.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <DocumentViewer document={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
