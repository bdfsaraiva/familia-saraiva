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

## Documento e assentos

- [`docs/linhagem.md`](docs/linhagem.md): a investigação, com as datas, as fontes e as dúvidas em aberto.
- [`docs/assentos`](docs/assentos): as 65 imagens dos registos, numeradas como no documento.

As imagens vêm do [Digitarq](https://digitarq.arquivos.pt) e pertencem ao Arquivo Distrital da Guarda e à Torre do Tombo. O documento tem a ligação para cada original.

Na ficha de cada pessoa, a secção **Documentos** mostra as páginas originais, lidas diretamente do Digitarq. A tabela `document_pages` guarda as páginas anterior e seguinte de cada uma. Uma fonte nova com ligação do Digitarq aparece logo, mesmo sem entrada nessa tabela.

## Adicionar e editar pessoas no site

O botão **Adicionar pessoas** pede um PIN e grava numa base de dados Postgres, na [Neon](https://neon.com). O site continua no GitHub Pages: mostra logo `public/data/tree.json` e troca-o pelos dados da base de dados quando ela responde. Se ela falhar, fica a versão publicada.

O PIN é verificado dentro da base de dados, que só guarda o hash. Cinco erros bloqueiam as tentativas durante dez minutos. Sem PIN, os visitantes só podem ler. Antes de cada edição ou remoção, a versão anterior fica na tabela `private.history`.

1. Corre `node scripts/build-import-sql.mjs` e executa `data/private/import.sql` no SQL Editor da Neon. Só é preciso uma vez.
2. Ativa a **Data API** com **Neon Auth** e deixa **Grant public schema access** por marcar.
3. Executa `db/api.sql`.
4. Define o PIN, com 6 a 12 algarismos: `select private.set_pin('...');`
5. Em `src/config.ts`, põe os endereços da Data API e do Neon Auth.

As pessoas adicionadas e as alterações feitas no site ficam só na base de dados. Não aparecem em `data/private/`.

Quando `db/api.sql` mudar, executa-o outra vez e carrega em **Refresh schema cache** na página da Data API. Não apaga dados nem o PIN.

## Dados e privacidade

Um site no GitHub Pages pode ser visto por qualquer pessoa. O site mostra toda a família, com as datas completas, incluindo as pessoas vivas.

| Versão | Ficheiro | Conteúdo | Vai para o GitHub |
| --- | --- | --- | --- |
| Completa | `data/private/` | Tudo, com as datas completas | Não, está no `.gitignore` |
| Pública | `public/data/tree.json` | O que `livingDetails` permitir | Sim |
| Da família | `public/data/tree.enc.json` | Tudo, cifrado com uma frase-passe | Sim, se a criares |

A opção `livingDetails`, em `data/settings.json`, decide o que se publica das pessoas vivas:

- `"hidden"`: nada. Os antepassados vivos aparecem como «Pessoa viva».
- `"year"`: nome, parentescos e ano de nascimento.
- `"full"`: tudo, incluindo as causas de morte, que as outras opções escondem. É a opção em uso.

Guarda uma cópia de `data/private/` fora do GitHub.

Conta como viva a pessoa sem registo de morte que possa ter nascido há menos de 110 anos. Quando falta a data, o ano é estimado pelos filhos, casamentos, pais e irmãos. Se alguém já morreu e a data não é conhecida, põe `"death": {}` na ficha. Para publicar tudo sobre uma pessoa viva em particular, junta o `id` dela a `publicPeople`, em `data/settings.json`.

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

`npm run check` falha se o ficheiro público ou o documento disserem mais sobre pessoas vivas do que essa opção permite.

| Ficheiro | Conteúdo |
| --- | --- |
| `people.json` | Pessoas, datas, lugares, notas e fontes |
| `families.json` | Casais, filhos e casamentos |
| `places.json` | Coordenadas dos lugares do mapa |
| `story.json` | Capítulos da História |
| `leads.json`, `checks.json` | Página «Por descobrir» |

Nos textos, `[I500008|Alberto Carlos]` cria uma ligação para a ficha. Um parágrafo com ligação a uma pessoa viva fica fora da versão pública se tiver uma data completa, ou sempre, com `"hidden"`. Para deixar outro de fora, junta `"private": true`.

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
