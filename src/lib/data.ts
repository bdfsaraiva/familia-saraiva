import type { TreeData } from './types';

interface EncryptedTree {
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

async function fetchJson<T>(name: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
  if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
  return response.json() as Promise<T>;
}

export const loadPublicTree = (): Promise<TreeData> => fetchJson<TreeData>('tree.json');

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/** Decrypts the family version in the browser. Rejects when the passphrase is wrong. */
export async function unlockFamilyTree(passphrase: string): Promise<TreeData> {
  const encrypted = await fetchJson<EncryptedTree>('tree.enc.json');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(encrypted.salt), iterations: encrypted.iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(encrypted.iv) }, key, fromBase64(encrypted.data));
  return JSON.parse(new TextDecoder().decode(plain)) as TreeData;
}
