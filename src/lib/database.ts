import { DATABASE } from '../config';
import type { Family, LifeEvent, Occupation, Person, Place, Sex } from './types';

export type Relation = 'child' | 'sibling' | 'partner' | 'parent';
export type PinStatus = 'ok' | 'wrong_pin' | 'locked';
export type Failure = Exclude<PinStatus, 'ok'> | 'invalid' | 'family_full' | 'has_relatives' | 'offline';

/** Everything about a person that can be written in the form. */
export interface PersonDetails {
  given: string;
  surname: string;
  sex: Sex;
  altNames?: string[];
  marriedName?: string;
  note?: string;
  birth?: LifeEvent;
  baptism?: LifeEvent;
  death?: LifeEvent;
  burial?: LifeEvent;
  occupations?: Occupation[];
}

export interface Addition {
  relative: string;
  relation: Relation;
  person: PersonDetails;
  /** Existing couple that receives the child, or family that receives the missing partner. */
  family?: string;
  marriage?: LifeEvent;
}

type Result<T> = ({ status: 'ok' } & T) | { status: Failure };

export const hasDatabase = Boolean(DATABASE.dataApiUrl && DATABASE.authUrl);

const EXPIRY_MARGIN_SECONDS = 30;
let token: { value: string; expiresAt: number } | undefined;

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

/** Short-lived token that identifies the visitor as anonymous. The Data API rejects requests without one. */
async function anonymousToken(): Promise<string> {
  if (token && token.expiresAt - EXPIRY_MARGIN_SECONDS > Date.now() / 1000) return token.value;
  const response = await fetch(`${trimSlash(DATABASE.authUrl)}/token/anonymous`);
  if (!response.ok) throw new Error(`Could not get a token: ${response.status}`);
  const body = (await response.json()) as { token: string; expires_at: number };
  token = { value: body.token, expiresAt: body.expires_at };
  return token.value;
}

async function call<T>(name: string, parameters: object = {}): Promise<T> {
  const response = await fetch(`${trimSlash(DATABASE.dataApiUrl)}/rpc/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await anonymousToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(parameters),
  });
  if (!response.ok) throw new Error(`${name} failed: ${response.status}`);
  return response.json() as Promise<T>;
}

async function change<T>(name: string, parameters: object): Promise<Result<T>> {
  try {
    return await call<Result<T>>(name, parameters);
  } catch (error) {
    console.error(error);
    return { status: 'offline' };
  }
}

type LatestTree = { people: Person[]; families: Family[]; places: Place[] };

/** Waits between attempts to read the tree. The database sleeps when idle and may take a moment to wake up. */
const RETRY_DELAYS = [1000, 3000, 6000];

export async function fetchTree(): Promise<LatestTree> {
  for (const delay of RETRY_DELAYS) {
    try {
      return await call<LatestTree>('get_tree');
    } catch (error) {
      console.warn(error);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return call<LatestTree>('get_tree');
}

export const checkPin = (pin: string) => change<object>('check_pin', { p_pin: pin });

export const addPerson = (pin: string, { relative, relation, person, family, marriage }: Addition) =>
  change<{ id: string }>('add_person', {
    p_pin: pin,
    p_relative: relative,
    p_relation: relation,
    p_person: person,
    p_family: family ?? null,
    p_marriage: marriage ?? null,
  });

/** `marriages` holds only the changed ones, by family id. An empty event clears the marriage. */
export const updatePerson = (pin: string, id: string, person: PersonDetails, marriages: Record<string, LifeEvent>) =>
  change<object>('update_person', { p_pin: pin, p_id: id, p_person: person, p_marriages: marriages });

export const removePerson = (pin: string, id: string) => change<object>('remove_person', { p_pin: pin, p_id: id });

export const FAILURE_TEXT: Record<Failure, string> = {
  wrong_pin: 'PIN errado. Ao fim de cinco erros, fica bloqueado durante dez minutos.',
  locked: 'Demasiadas tentativas. Espera dez minutos e tenta outra vez.',
  invalid: 'Há um campo que não foi aceite. Confirma o nome e as datas.',
  family_full: 'Esta pessoa já tem o pai e a mãe na árvore.',
  has_relatives: 'Há outras pessoas ligadas à árvore só por esta. Apaga essas primeiro.',
  offline: 'Não foi possível falar com a base de dados. Nada foi alterado. Tenta outra vez daqui a pouco.',
};
