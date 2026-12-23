# Família Saraiva

Árvore genealógica interativa, feita com React, TypeScript e Vite. É um site estático, preparado para o GitHub Pages.

Ao clicar numa pessoa, a ficha mostra uma pequena árvore só com os pais, os irmãos e os filhos.

## Pôr online

1. Cria um repositório vazio no GitHub, por exemplo `familia-saraiva`.
2. Em **Settings → Pages → Source**, escolhe **GitHub Actions**.
3. Envia o projeto:

   ```bash
   git remote add origin git@github.com:<utilizador>/familia-saraiva.git
   git push -u origin main
   ```

O workflow `.github/workflows/deploy.yml` testa, compila e publica a cada push em `main`.

## Dados e privacidade

Um site no GitHub Pages pode ser visto por qualquer pessoa. Por isso há duas versões dos dados:

| Versão | Ficheiro | Conteúdo | Vai para o GitHub |
| --- | --- | --- | --- |
| Completa | `data/private/` | Toda a família | Não, está no `.gitignore` |
| Pública | `public/data/tree.json` | Só pessoas falecidas. Os antepassados vivos aparecem como «Pessoa viva» | Sim |
| Da família | `public/data/tree.enc.json` | Tudo, cifrado com uma frase-passe | Sim, se a criares |

Guarda uma cópia de `data/private/` fora do GitHub.

Conta como viva a pessoa sem registo de morte que possa ter nascido há menos de 110 anos. Quando falta a data, o ano é estimado pelos filhos, casamentos, pais e irmãos. Se alguém já morreu e a data não é conhecida, põe `"death": {}` na ficha. Para mostrar uma pessoa viva que tenha autorizado, junta o `id` dela a `publicPeople`, em `data/settings.json`.

### Criar a versão da família

```bash
npm run data      # gera a versão pública
npm run encrypt   # pede a frase-passe e cifra a versão completa
```

Aparece então o botão «Versão da família». O ficheiro cifrado fica público, por isso usa uma frase longa e que não uses noutro sítio. Quem a tiver consegue ler tudo, e mudar a frase não protege versões antigas que fiquem no histórico do Git.

## Atualizar a árvore

1. Edita os ficheiros em `data/private/`.
2. Corre `npm run data`, `npm run check` e, se usares a versão da família, `npm run encrypt`.
3. Faz commit e push.

`npm run check` falha se o ficheiro público tiver o nome ou a data de nascimento de alguém que possa estar vivo.

| Ficheiro | Conteúdo |
| --- | --- |
| `people.json` | Pessoas, datas, lugares, notas e fontes |
| `families.json` | Casais, filhos e casamentos |
| `places.json` | Coordenadas dos lugares do mapa |
| `story.json` | Capítulos da História |
| `leads.json`, `checks.json` | Página «Por descobrir» |

Nos textos, `[I500008|Alberto Carlos]` cria uma ligação para a ficha. Um parágrafo com ligação a uma pessoa viva fica fora da versão pública. Se falar de alguém vivo sem ligação, junta `"private": true`.

## Desenvolvimento

```bash
npm install
npm run dev
npm test
npm run build
```

- `src/lib`: árvore, parentescos, datas e disposição dos gráficos, sem React.
- `src/components`: vistas e fichas.
- `scripts`: geração, cifra e verificação dos dados.
