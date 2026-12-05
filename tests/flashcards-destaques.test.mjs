import test from 'node:test';
import assert from 'node:assert/strict';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const now = Date.UTC(2026, 11, 5, 15);
let n = 0;
const makeId = prefix => `${prefix}-${++n}`;
const base = () => ({ cycleItems: [{ id: 1, subject: 'Química', topicos: [{ id: 't1', nome: 'Estequiometria' }] }], flashcards: { cards: [], states: {}, reviews: [] } });
const nota = 'A massa molar da água é 18 g/mol. O número de Avogadro vale 6,02 × 10²³ partículas por mol. Rendimento é a razão entre o obtido e o teórico.';
const hl = (id, quote, cor = 'amarelo', alvo = 'nota:n1') => ({ id, alvo, quote, offset: nota.indexOf(quote), cor });
const sync = (data, highlights, texts = { 'nota:n1': nota }) => core.syncHighlights(data, { highlights, textOf: alvo => alvo in texts ? texts[alvo] : null, topicOf: alvo => alvo.startsWith('nota:') ? 't1' : '', makeId, now });

test('lacuna: trecho curto some da frase em volta; trecho longo esconde a palavra-chave', () => {
    assert.deepEqual(core.clozeOf('18 g/mol', 'A massa molar da água é 18 g/mol.'), { front: 'A massa molar da água é […].', back: '18 g/mol' });
    const long = core.clozeOf('Rendimento é a razão entre o obtido e o teórico', '');
    assert.equal(long.back, 'Rendimento');
    assert.ok(long.front.startsWith('[…] é a razão'));
    assert.equal(core.sentenceAround(nota, 'Avogadro', nota.indexOf('Avogadro')), 'O número de Avogadro vale 6,02 × 10²³ partículas por mol.');
    assert.equal(core.clozeOf('de', ''), null, 'sem palavra que valha a lacuna, não cria');
});

test('destaque amarelo/verde vira cartão no baralho do conteúdo, ligado ao destaque; azul não (padrão)', () => {
    const data = base();
    const out = sync(data, [hl('d1', '18 g/mol'), hl('d2', 'Avogadro', 'verde'), hl('d3', 'teórico', 'azul')]);
    assert.equal(out.made.length, 2);
    const card = data.flashcards.cards.find(c => c.highlightId === 'd1');
    assert.equal(card.deckId, 't:t1');
    assert.equal(card.alvo, 'nota:n1');
    assert.equal(card.source, 'destaque');
    assert.equal(card.back, '18 g/mol');
    assert.equal(sync(data, [hl('d1', '18 g/mol'), hl('d2', 'Avogadro', 'verde')]).made.length, 0, 'não duplica');
    data.flashcards.config = { colors: ['azul'] };
    assert.equal(sync(data, [hl('d3', 'teórico', 'azul')]).made.length, 1, 'chave por cor nas configurações');
});

test('editar o texto atualiza o cartão; apagar o destaque arquiva (sem perder o histórico)', () => {
    const data = base();
    sync(data, [hl('d1', '18 g/mol')]);
    const card = data.flashcards.cards[0];
    data.flashcards.states[card.id] = { reps: 3, s: 5, d: 5, dueAt: now - 1, lastReviewedAt: now - 5 * core.DAY };
    const novo = nota.replace('A massa molar da água é 18 g/mol.', 'A massa molar de H₂O é 18 g/mol.');
    assert.equal(sync(data, [hl('d1', '18 g/mol')], { 'nota:n1': novo }).updated, 1);
    assert.equal(card.front, 'A massa molar de H₂O é […].');
    assert.equal(data.flashcards.states[card.id].reps, 3, 'o estado de memória continua');
    assert.equal(sync(data, []).archived, 1);
    assert.equal(card.archived, true);
    assert.ok(data.flashcards.cards.includes(card), 'arquivado continua guardado');
    assert.equal(core.queue(data, { now }).items.length, 0, 'arquivado sai da revisão');
    assert.equal(core.statsByDeck(data, now).get('t:t1'), undefined);
    assert.equal(sync(data, [hl('d1', '18 g/mol')]).restored, 1, 'desfazer a borracha devolve o cartão');
    assert.equal(core.queue(data, { now }).items.length, 1);
});

test('texto que sumiu da nota arquiva; destaque do arquivo do caderno usa a frase guardada', () => {
    const data = base();
    sync(data, [hl('d1', '18 g/mol')]);
    assert.equal(sync(data, [hl('d1', '18 g/mol')], { 'nota:n1': 'Outro texto.' }).archived, 1);
    const arq = { id: 'd9', alvo: 'arq:quimica-esteq#s1', quote: 'mol', offset: 0, cor: 'verde', ctx: 'A unidade de quantidade de matéria é o mol.' };
    const out = sync(data, [arq]);
    assert.equal(out.made[0].front, 'A unidade de quantidade de matéria é o […].');
    assert.equal(out.made[0].deckId, 'livre', 'sem conteúdo conhecido vai para o Baralho livre');
});

test('apagar o cartão à mão não faz o destaque recriar; contador do caderno', () => {
    const data = base();
    sync(data, [hl('d1', '18 g/mol'), hl('d2', 'Avogadro')]);
    data.flashcards.cards.push({ id: 'ia1', deckId: 't:t1', front: 'Pergunta da IA', back: 'x', notebook: 'caderno-t1' });
    assert.equal(core.fromNotebook(data, { alvos: ['nota:n1'], notebook: 'caderno-t1' }), 3);
    data.flashcards.cards = data.flashcards.cards.filter(c => c.highlightId !== 'd1');
    assert.equal(sync(data, [hl('d1', '18 g/mol'), hl('d2', 'Avogadro')]).made.length, 0);
    assert.equal(core.fromNotebook(data, { alvos: ['arq:outro#'] }), 0);
});

test('IA do caderno: usa só o texto do caderno e avisa quando ele está vazio ou só tem imagem', async () => {
    const { readFile } = await import('node:fs/promises');
    await import('../cadernos-core.js');
    const C = globalThis.KingCadernosCore;
    assert.equal(C.fonteIa([{ titulo: 'Só imagem', texto: '![foto](data:image/png;base64,AAA)' }]).texto, '');
    assert.equal(C.fonteIa([{ titulo: 'Vazio', texto: '' }]).texto, '');
    const cad = await readFile(new URL('../cadernos.js', import.meta.url), 'utf8');
    const fn = cad.slice(cad.indexOf('async function gerarFlashcards'), cad.indexOf('function revisaoPeriodo'));
    assert.match(fn, /fonteOuErro\(partes\)/, 'caderno vazio vira aviso, não pedido à IA');
    assert.match(fn, /source: fonte\.texto/);
    assert.match(fn, /sourceType: 'text'/, 'só o material do aluno, sem conhecimento geral');
    assert.match(fn, /F\.suggest\(/, 'prévia com aceitar, editar, descartar e aceitar todos');
    assert.match(cad, /ctx: fraseDe\(s, t\)/, 'destaque guarda a frase para a lacuna');
    assert.match(cad, /sentenceAround\?\.\(usar\.textContent/, 'a frase vem do parágrafo do trecho');
});
