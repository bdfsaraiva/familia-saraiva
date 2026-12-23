// Encrypts the full tree into public/data/tree.enc.json with a passphrase chosen by the owner.
import { webcrypto as crypto } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { loadFullData, loadSettings } from './privacy.mjs';

const OUTPUT = new URL('../public/data/', import.meta.url);
const ITERATIONS = 600_000;
const MIN_LENGTH = 14;

function askHidden(question) {
  return new Promise((resolve) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    prompt.question(question, (answer) => {
      prompt.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    prompt._writeToOutput = () => {};
  });
}

async function readPassphrase() {
  if (process.env.FAMILY_PASSPHRASE) return process.env.FAMILY_PASSPHRASE;
  const first = await askHidden('Frase-passe da família: ');
  const second = await askHidden('Repete a frase-passe: ');
  if (first !== second) throw new Error('As frases-passe não coincidem.');
  return first;
}

const passphrase = await readPassphrase();
if (passphrase.length < MIN_LENGTH) {
  console.error(`Usa pelo menos ${MIN_LENGTH} caracteres. O ficheiro cifrado fica público, por isso a frase tem de ser difícil de adivinhar.`);
  process.exit(1);
}
if (!existsSync(new URL('tree.json', OUTPUT))) throw new Error('Run "npm run data" first.');

const settings = loadSettings();
const payload = {
  scope: 'family',
  hasPrivateData: true,
  rootPerson: settings.rootPerson,
  descendantsFrom: settings.descendantsFrom,
  ...loadFullData(),
};
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
  material,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt'],
);
const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
const base64 = (bytes) => Buffer.from(bytes).toString('base64');

writeFileSync(
  new URL('tree.enc.json', OUTPUT),
  JSON.stringify({ iterations: ITERATIONS, salt: base64(salt), iv: base64(iv), data: base64(cipher) }),
);
const publicTree = JSON.parse(readFileSync(new URL('tree.json', OUTPUT), 'utf8'));
writeFileSync(new URL('tree.json', OUTPUT), JSON.stringify({ ...publicTree, hasPrivateData: true }));
console.log('Encrypted family tree written to public/data/tree.enc.json.');
