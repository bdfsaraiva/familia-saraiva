import { Fragment } from 'react';
import { useTree } from '../TreeContext';
import { PersonLink } from './PersonLink';

const TOKEN = /\[(I\d+)(?:\|([^\]]+))?\]|\[([^\]]+)\]\((https:[^)]+)\)/g;

/** Renders `[I500008|Alberto Carlos]` as a person link and `[text](https://…)` as an external link. */
export function RichText({ text }: { text: string }) {
  const { tree } = useTree();
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [token, id, label, linkText, url] = match;
    parts.push(<Fragment key={end}>{text.slice(end, match.index)}</Fragment>);
    end = match.index + token.length;
    if (url) {
      parts.push(<a key={end} href={url} target="_blank" rel="noreferrer">{linkText}</a>);
    } else {
      parts.push(tree.has(id) ? <PersonLink key={end} person={tree.person(id)}>{label}</PersonLink> : label);
    }
  }
  return <>{parts}{text.slice(end)}</>;
}
