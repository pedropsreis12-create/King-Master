# King Master: regras para as próximas sessões do Claude

O site é público (GitHub Pages). **Nunca coloque chave de API, senha ou e-mail real no código.**
Não integre nenhuma IA nova; use o Gemini que o site já tem.

## Cadernos de revisão (pasta `cadernos/`)

Quando o Pedro mandar uma aula, um resumo, um texto ou uma foto para virar caderno:

1. **Descubra o assunto no checklist.** Rode `node scripts/cadernos.mjs procurar <palavras>`.
   O resultado mostra o id (ex.: `mat-02.4`) e o caminho do arquivo.
   - Se houver mais de um assunto possível, ou nenhum, **pergunte ao Pedro** antes de salvar.
   - Um caderno do conteúdo inteiro usa o id do conteúdo (ex.: `mat-02`) e o arquivo `_conteudo.md`.
2. **Caminho do arquivo:** `cadernos/<materia>/<conteudo>/<assunto>.md`, tudo minúsculo, sem acento e com hífens.
   O comando `node scripts/cadernos.mjs caminho <id>` mostra o caminho certo.
3. **Cabeçalho obrigatório** no início do arquivo:
   ```
   ---
   assunto: mat-02.4
   titulo: Regra de Três Simples
   ---
   ```
4. **Reescreva de forma didática**, em português simples:
   - títulos (`##` para cada aula e `###` dentro dela) e explicação mais clara;
   - exemplos resolvidos, passo a passo;
   - fórmulas em LaTeX: `$...$` na linha e `$$...$$` em bloco (o site mostra com KaTeX);
   - "Pegadinhas do ENEM";
   - no fim, um **Resumo** e **3 a 5 perguntas de revisão**.
   - **Mantenha tudo o que o Pedro escreveu.** Não invente nada fora do assunto.
5. **Imagens** só quando o Pedro pedir ou mandar uma foto.
   - Ficam em `cadernos/img/`, com no máximo 300 KB (webp ou jpg); esquemas, de preferência em SVG.
   - No texto, use `![descrição](cadernos/img/nome.webp)`.
6. **Sempre acrescente; nunca apague.** Cada aula nova entra no fim do arquivo como uma seção nova, com data e título:
   `## 2026-12-04 · Nome da aula`.
   Só apague ou reescreva o que já existe se o Pedro pedir com essas palavras.
   (Os destaques e anotações do Pedro ficam presos a cada seção `##`. Por isso, não troque o título de uma seção que já existe.)
7. **Atualize o índice e confira:**
   ```
   node scripts/cadernos.mjs indice
   node --test tests/cadernos-arquivos.test.mjs
   ```
   **Crie também os flashcards** do que entrou no caderno, em `cadernos/flashcards.json`
   (lista do id do assunto, `["frente", "verso"]`; afirmação de V ou F começa o verso com "Verdadeiro — " ou "Falso — ").
   Só acrescente no fim da lista: a posição é o id do cartão. O Pedro adiciona à conta dele com um clique, em Flashcards ou no caderno.
8. **Publique.** Se a mudança foi **só dentro de `cadernos/`** e o teste passou, pode ir direto para a `main`.
   Qualquer mudança em código fica num ramo (branch) separado, passa por todos os testes (`node --test tests/*.test.mjs`) e então é publicada.
9. **Termine com uma linha** dizendo onde o conteúdo foi salvo, por exemplo:
   `Salvo em cadernos/matematica/razao-proporcao-e-regra-de-tres/regra-de-tres-simples.md (seção "2026-12-04 · Regra de três").`

## Modo anotação (sessão de estudo)

Ativação: quando eu escrever "iniciar sessão" (ou "começar estudo"),
seguido opcionalmente da matéria/conteúdo/assunto.

Durante a sessão:
- Tudo que eu mandar (texto, foto, print, áudio transcrito) é anotação de
  aula. Responda APENAS "OK". Sem comentários, sem perguntas, sem resumo.
- Exceção: se eu começar a mensagem com "?", é uma pergunta: responda
  normalmente e curto, e depois volte a responder só "OK".
- Não escreva nada nos arquivos durante a sessão; só guarde as anotações
  na conversa.

Finalização: quando eu escrever "fim da sessão" (ou "terminei"):
1. Identifique matéria > conteúdo > assunto(s) pelo checklist do site
   (checklist-data.js). Se não der para saber com certeza, pergunte UMA
   vez antes de salvar.
2. Para cada assunto, escreva no caderno dele em
   cadernos/<materia>/<conteudo>/<assunto>.md (crie se não existir) uma
   NOVA seção no fim, com a data e o título da aula. Nunca apague nem
   reescreva o que já existe.
3. A seção segue o modelo do caderno:
   - Perguntas-chave
   - Anotações: tudo o que eu anotei, organizado, com explicação mais
     clara, títulos, exemplos resolvidos, fórmulas em LaTeX ($...$) e os
     blocos "Atenção ENEM", "Pegadinha" e "Exemplo resolvido" quando
     couber.
   - Resumo (até 5 linhas)
   - Perguntas de revisão (3 a 5)
4. Complete o que faltou: compare com os tópicos do assunto no checklist e
   com o que o ENEM cobra. O que eu não anotei e for importante entra num
   bloco "Complemento (não estava nas suas anotações)", para eu saber o
   que é meu e o que foi acrescentado. Não invente fora do assunto.
5. Se eu mandei foto ou pedi imagem/esquema, salve em cadernos/img/
   (comprimida, máx. 300 KB; esquemas em SVG).
6. Atualize cadernos/indice.json, rode o teste dos cadernos e publique
   (mudança só em cadernos/ pode ir direto para a main).
7. Responda em no máximo 3 linhas: onde salvou, quantas seções e o que
   foi completado.

Nada pessoal vai para os cadernos: o repositório é público.

## Regras gerais do site

- Trabalhe num ramo, não direto na `main` (exceto o caso dos cadernos acima).
- Nunca perca dados salvos do Pedro (`appData`, nuvem). Mudanças de formato precisam manter o que já existe.
- A cada mudança de código: aumente a versão do service worker (`sw.js`, `CACHE_VERSION`) e o `?v=` dos arquivos no `index.html`, e rode `node --test tests/*.test.mjs`.
- Fale com o Pedro em português simples, sem código.
