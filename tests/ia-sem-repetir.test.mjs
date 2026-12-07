// A IA não repete cartões/questões que o aluno já tem, e o aluno escolhe o tipo de cartão ao criar com IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../flashcards-core.js');
await import('../mock-exam-core.js');
const core = globalThis.KingFlashcardsCore;
const mock = globalThis.KingMockExamCore;
const ler = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
let n = 0;
const makeId = prefix => `${prefix}-${++n}`;

test('parecido: mesma pergunta com outras palavras é parecida; assunto diferente não é', () => {
    assert.ok(core.similarity('Qual a função da mitocôndria?', 'Qual é a função das mitocôndrias na célula?') >= 0.6);
    assert.ok(core.similarity('Qual a função do ribossomo?', 'Qual a função da mitocôndria?') < 0.6);
    assert.ok(core.nearDuplicate('A {{mitocôndria}} produz ATP.', ['A mitocôndria produz ATP']));
    assert.equal(core.nearDuplicate('O que é osmose?', []), false);
});

test('a IA não traz de volta cartões iguais ou parecidos com os do deck, nem repetidos na mesma leva', () => {
    const existing = [{ front: 'Qual a função da mitocôndria?', back: 'Produzir ATP' }, { front: 'X', back: 'y', archived: true, cloze: { text: 'O {{ribossomo}} faz proteínas.' } }];
    const out = core.validateCandidates({ cards: [
        { front: 'Qual é a função das mitocôndrias na célula?', back: 'ATP' },
        { front: 'O que é osmose na membrana?', back: 'Passagem de água' },
        { front: 'Osmose na membrana: o que é?', back: 'Água passando' },
        { front: 'O ribossomo faz proteínas?', back: 'Sim' },
    ] }, existing);
    assert.deepEqual(out.map(card => card.front), ['O que é osmose na membrana?', 'O ribossomo faz proteínas?'], 'cartão arquivado não bloqueia');
});

test('lista enviada à IA: cartões do deck, mais novos primeiro, um por grupo de lacunas, sem arquivados', () => {
    const list = core.avoidList([
        { front: 'Velho?', back: 'v', createdAt: 1 },
        { front: 'A […] produz ATP.', back: 'b', createdAt: 5, cloze: { group: 'g', index: 0, text: 'A {{mitocôndria}} produz {{ATP}}.' } },
        { front: 'A mitocôndria produz […].', back: 'b', createdAt: 5, cloze: { group: 'g', index: 1, text: 'A {{mitocôndria}} produz {{ATP}}.' } },
        { front: 'Arquivado', back: 'a', createdAt: 9, archived: true },
    ]);
    assert.deepEqual(list, ['A {{mitocôndria}} produz {{ATP}}.', 'Velho? → v']);
    assert.equal(core.avoidList(Array.from({ length: 60 }, (_, i) => ({ front: `Pergunta ${i}`, back: 'r', createdAt: i }))).length, 40);
});

test('salvar com tipo: lacuna vira grupo, V ou F vira cartão de verdade, pergunta fica pergunta', () => {
    const data = {};
    const cloze = core.addTyped(data, { deckId: 't:1', front: 'A {{mitocôndria}} produz {{ATP}}.', back: 'Respiração', kind: 'lacuna', makeId });
    assert.equal(cloze.created, true);
    assert.equal(cloze.cards.length, 2);
    assert.ok(cloze.cards.every(card => card.type === 'cloze'));
    assert.equal(core.addTyped(data, { deckId: 't:1', front: 'A {{mitocôndria}} produz {{ATP}}.', back: 'x', kind: 'lacuna', makeId }).reason, 'duplicate');
    const tf = core.addTyped(data, { deckId: 't:1', front: 'A água ferve a 50 °C ao nível do mar.', back: 'Falso — ferve a 100 °C.', kind: 'vf', makeId });
    assert.equal(tf.card.type, 'tf');
    assert.equal(tf.card.tf, false);
    assert.equal(core.typeOf(tf.card), 'tf');
    const qa = core.addTyped(data, { deckId: 't:1', front: 'Qual é a fórmula da velocidade média?', back: '$v = \\frac{\\Delta s}{\\Delta t}$', kind: 'formula', makeId });
    assert.equal(core.typeOf(qa.card), 'formula');
    const semTipo = core.addTyped(data, { deckId: 't:1', front: 'Afirmação sem resposta clara', back: 'Talvez', kind: 'vf', makeId });
    assert.equal(semTipo.card.type, undefined, 'verso sem Verdadeiro/Falso vira pergunta comum');
});

test('questões: enunciado parecido com outro já existente fica de fora', () => {
    const base = { choices: ['a1', 'b2', 'c3', 'd4', 'e5'], correctIndex: 1, explanation: 'Explicação com mais de vinte letras.', subject: 'Biologia', topic: 'Célula' };
    const antigo = 'Em uma célula animal, a mitocôndria é a organela responsável pela respiração celular e produção de energia. Qual é essa função?';
    const out = mock.validate({ questions: [
        { ...base, stem: 'Em uma célula animal, as mitocôndrias são organelas responsáveis pela respiração celular e pela produção de energia. Que função é essa?' },
        { ...base, stem: 'Durante a fotossíntese, os cloroplastos das folhas captam luz solar para produzir glicose. Qual pigmento participa disso?' },
    ] }, ['Biologia'], 10, [{ stem: antigo }]);
    assert.equal(out.length, 1);
    assert.match(out[0].stem, /fotossíntese/);
    assert.ok(mock.parecida(antigo, [antigo.replace('Qual é essa função?', 'Diga qual é.')]));
});

test('tela e IA: escolher o tipo ao criar com IA e mandar os cartões/questões que já existem', () => {
    const fc = ler('flashcards.js'), cloud = ler('cloud-sync.js'), cad = ler('cadernos.js'), qb = ler('questoes-banco.js');
    for (const nome of ['Misto', 'Pergunta', 'Lacuna', 'Fórmula', 'V ou F']) assert.ok(fc.includes(`'${nome}']`), nome);
    assert.match(fc, /\['occlusion', 'Imagem'\], \['photo', 'Foto \(IA\)'\]/);
    assert.match(fc, /core\.addTyped\(appData/);
    assert.match(fc, /avoid = core\.avoidList\(mineCards\)/);
    assert.match(fc, /generate\(\{ type: kind, avoid \}\)/);
    assert.match(cad, /generate: async \(\{ type = 'misto', avoid = \[\] \} = \{\}\)/);
    assert.match(cad, /avoid: window\.KingQuestoesBanco\?\.evitar/);
    assert.match(qb, /function evitar\(/);
    assert.match(qb, /parecida\(String\(q\.stem/);
    assert.match(cloud, /<cartoes_existentes>/);
    assert.match(cloud, /lacuna: 'Todos os cartões são de lacuna/);
    assert.match(cloud, /vf: 'Todos os cartões são de verdadeiro ou falso/);
    assert.doesNotMatch(cloud + fc, /AIza[0-9A-Za-z_-]{20,}/, 'nenhuma chave no código');
});
