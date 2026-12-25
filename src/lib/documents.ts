import type { Source } from './types';

const DIGITARQ = 'https://digitarq.arquivos.pt';

/** Source whose original page can be shown on the site. */
export interface ScannedDocument {
  title: string;
  /** Address of the page in the Digitarq viewer. */
  url: string;
  /** Digitarq file ids in reading order: the page before, the page itself and the page after, when they exist. */
  pages: number[];
  /** Position in `pages` of the page that names the person. */
  main: number;
}

export const pageImage = (file: number): string => `${DIGITARQ}/rdigital/dissemination?fileId=${file}`;

/** Address of another page of the same book in the Digitarq viewer. */
export const pageUrl = (document: ScannedDocument, file: number): string =>
  document.url.replace(/selectedFile=\d+/, `selectedFile=${file}`);

/** Returns nothing when the source has no scanned page, such as a catalogue entry or what the family remembers. */
export function toDocument({ title, url, previousPage, nextPage }: Source): ScannedDocument | undefined {
  if (!url?.startsWith(`${DIGITARQ}/fileViewer/`)) return undefined;
  const file = Number(new URL(url).searchParams.get('selectedFile'));
  if (!file) return undefined;
  const pages = [previousPage, file, nextPage].filter((page) => page !== undefined);
  return { title, url, pages, main: pages.indexOf(file) };
}
