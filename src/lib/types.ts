export type Sex = 'M' | 'F';

export interface LifeEvent {
  /** ISO date with optional month and day: 1903, 1903-03 or 1903-03-23. */
  date?: string;
  place?: string;
  /** Key of an entry in `places`, when the event is shown on the map. */
  mapPlace?: string;
  /** Portuguese qualifier shown before the date, such as "c." or "antes de". */
  qualifier?: string;
  cause?: string;
}

export interface Occupation extends LifeEvent {
  title: string;
}

export interface Source {
  title: string;
  /** Missing when the source is not online, such as what the family remembers. */
  url?: string;
  /** Digitarq file ids of the pages around the one in `url`, because many records span two pages. */
  previousPage?: number;
  nextPage?: number;
}

export interface Person {
  id: string;
  given: string;
  surname: string;
  sex: Sex;
  altNames?: string[];
  marriedName?: string;
  birth?: LifeEvent;
  baptism?: LifeEvent;
  /** An empty object means that the person has died and no details are known. */
  death?: LifeEvent;
  burial?: LifeEvent;
  occupations?: Occupation[];
  note?: string;
  sources?: Source[];
  origin?: 'family' | 'matched';
  /** Set only in the public data, for people whose details are withheld. */
  living?: boolean;
  /** Added on the website, so it can also be removed there. */
  added?: boolean;
}

export interface Family {
  id: string;
  partners: string[];
  children: string[];
  marriage?: LifeEvent;
}

export interface Place {
  name: string;
  lat: number;
  lon: number;
  approximate?: boolean;
}

export interface TextItem {
  title: string;
  text: string;
}

export interface Check extends TextItem {
  people: string[];
}

export interface Chapter {
  title: string;
  when?: string;
  blocks: { text: string; highlight?: boolean }[];
}

export interface TreeData {
  scope: 'public' | 'family';
  hasPrivateData: boolean;
  rootPerson: string;
  descendantsFrom: string;
  people: Person[];
  families: Family[];
  places: Place[];
  story: { title: string; intro: string; chapters: Chapter[] };
  leads: TextItem[];
  checks: Check[];
}
