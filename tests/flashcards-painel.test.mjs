import test from 'node:test';
import assert from 'node:assert/strict';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const now = Date.UTC(2026, 11, 5, 15);
let n = 0;
const makeId = prefix => `${prefix}-${++n}`;

function world() {
    const data = { cycleItems: [{ id: 1, subject: 'Física', topicos: [{ id: 'f1', nome: 'Cinemática' }, { id: 'f2', nome: 'Óptica' }] }, { id: 2, subject: 'Química', topicos: [{ id: 'q1', nome: 'Mol' }] }], flashcards: { cards: [], states: {}, reviews: [], version: 2 } };
    const add = (deckId, front, state) => { const card = core.addCard(data, { deckId, front, back: 'resposta', makeId, now }).card; if (state) data.flashcards.states[card.id] = state; return card; };
    const due = { reps: 2, s: 3, d: 5, dueAt: now - 1000, lastReviewedAt: now - 3 * core.DAY };
    const later = { reps: 2, s: 3, d: 5, dueAt: now + 2 * core.DAY, lastReviewedAt: now - core.DAY };
    const a = add('t:f1', 'Velocidade média?', due), b = add('t:f1', 'Aceleração?', later), c = add('t:f2', 'Lei de Snell?', { ...due, misses: 4 });
    add('t:q1', 'O que é mol?'); add('livre', 'Pergunta solta?');
    const rev = (card, rating, daysAgo = 1) => data.flashcards.reviews.push({ id: makeId('r'), cardId: card.id, rating, at: now - daysAgo * core.DAY });
    rev(a, 'good'); rev(a, 'good'); rev(b, 'again'); rev(b, 'good'); rev(c, 'again'); rev(c, 'again'); rev(c, 'again'); rev(c, 'good'); rev(a, 'again', 200);
    return { data, a, b, c };
}

test('matérias fechadas: soma vencidos, novos e previsão de 7 dias de todos os conteúdos', () => {
    const { data } = world(), stats = core.subjectStats(data, now);
    const fis = stats.get('1');
    assert.equal(fis.total, 3);
    assert.equal(fis.due, 2);
    assert.equal(fis.new, 0);
    assert.equal(fis.stubborn, 1);
    assert.equal(fis.week[0], 2);
    assert.equal(fis.week[2], 1);
    assert.equal(stats.get('2').new, 1);
    assert.equal(stats.get(core.FREE).total, 1, 'Baralho livre à parte');
});

test('mapa de erros: tamanho = cartões, cor = taxa de erro recente; Baralho livre fora', () => {
    const { data } = world(), map = core.heatmap(data, { now });
    const f1 = map.find(row => row.topicId === 'f1'), f2 = map.find(row => row.topicId === 'f2'), q1 = map.find(row => row.topicId === 'q1');
    assert.equal(f1.cards, 2);
    assert.equal(f1.reviews, 4, 'a revisão de 200 dias atrás não conta');
    assert.equal(f1.rate, 0.25);
    assert.equal(core.heatLevel(f1.rate), 'mid');
    assert.equal(core.heatLevel(f2.rate), 'high');
    assert.equal(q1.rate, null);
    assert.equal(core.heatLevel(q1.rate), 'none');
    assert.equal(core.heatLevel(0.1), 'low');
    assert.ok(!map.some(row => row.deckId === core.FREE));
});

test('mais errados de um conteúdo, e arquivar/desarquivar sem perder nada', () => {
    const { data, a, b, c } = world();
    assert.deepEqual(core.mostMissed(data, 't:f2').map(row => [row.card.id, row.misses]), [[c.id, 4]]);
    assert.deepEqual(core.mostMissed(data, 't:f1').map(row => row.card.id), [a.id, b.id].filter(id => core.mostMissed(data, 't:f1').some(row => row.card.id === id)));
    const states = JSON.stringify(data.flashcards.states);
    assert.equal(core.archiveCards(data, [a.id, b.id]), 2);
    assert.equal(core.queue(data, { now }).items.some(row => [a.id, b.id].includes(row.card.id)), false, 'arquivado sai da revisão');
    assert.equal(core.subjectStats(data, now).get('1').total, 1);
    assert.equal(JSON.stringify(data.flashcards.states), states);
    assert.equal(core.archiveCards(data, [a.id], false), 1);
    assert.equal(a.archived, undefined);
    assert.equal(core.subjectStats(data, now).get('1').total, 2);
});
