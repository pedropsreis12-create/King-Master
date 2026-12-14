import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const DAY = core.DAY, now = Date.UTC(2026, 11, 4, 15);

test('FSRS-5: primeiro contato usa a estabilidade inicial dos pesos padrão', () => {
    const errou = new Date(core.review({}, 'again', now).dueAt), hoje = new Date(now);
    assert.equal(errou.getTime(), new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1).getTime(), 'errou: volta no dia seguinte, logo cedo');
    assert.equal(core.review({}, 'again', now).intervalDays, 1);
    assert.equal(core.review({}, 'hard', now).intervalDays, 1);
    assert.equal(core.review({}, 'good', now).intervalDays, 3);
    assert.equal(core.review({}, 'easy', now).intervalDays, 16);
    assert.ok(Math.abs(core.interval(10, 0.9) - 10) < 1e-6, 'na meta de 90% o intervalo é a própria estabilidade');
    assert.ok(Math.abs(core.retrievability(10, 10) - 0.9) < 1e-9);
    assert.throws(() => core.review({}, 'talvez', now));
});

test('FSRS-5: acertar na hora certa aumenta o intervalo; errar derruba e conta como erro', () => {
    const first = core.review({}, 'good', now);
    const second = core.review(first, 'good', first.dueAt);
    assert.ok(second.intervalDays >= 9 && second.intervalDays <= 13, `intervalo ${second.intervalDays}`);
    assert.ok(second.d < first.d + 0.01 && second.d > 5, 'dificuldade quase igual no "acertei"');
    const easy = core.review(first, 'easy', first.dueAt);
    assert.ok(easy.intervalDays > second.intervalDays * 2);
    const lapse = core.review(second, 'again', second.dueAt);
    assert.ok(lapse.s < second.s, 'esquecer reduz a estabilidade');
    assert.equal(lapse.lapses, 1); assert.equal(lapse.misses, 1);
    assert.ok(lapse.d > second.d, 'errar deixa o cartão mais difícil');
});

test('meta de lembrança menor dá intervalos maiores', () => {
    assert.ok(core.review({}, 'good', now, { retention: 0.8 }).intervalDays > core.review({}, 'good', now, { retention: 0.95 }).intervalDays);
});

test('errado 4 vezes vira teimoso', () => {
    let state = {};
    for (let i = 0; i < 3; i++) state = core.review(state, 'again', now + i * DAY);
    assert.equal(core.stubborn(state), false);
    state = core.review(state, 'again', now + 4 * DAY);
    assert.equal(core.stubborn(state), true);
});

test('migração SM-2 → FSRS: nenhum cartão revisado volta a novo e a data marcada não muda', () => {
    const old = { ease: 2.5, repetitions: 3, intervalDays: 15, lastReviewedAt: now - 5 * DAY, dueAt: now + 10 * DAY, lapses: 1, successes: 3, lastRating: 'good' };
    const s = core.fromSM2(old);
    assert.equal(core.isNew(s), false);
    assert.equal(s.s, 15); assert.equal(s.d, 5); assert.equal(s.dueAt, old.dueAt); assert.equal(s.misses, 1);
    assert.equal(core.fromSM2({ ...old, ease: 1.3 }).d, 10, 'facilidade mínima = mais difícil');
    assert.equal(core.fromSM2({ ...old, ease: 3.5 }).d, 1);
    const forgot = core.fromSM2({ ease: 2.1, repetitions: 0, intervalDays: 10 / 1440, lastReviewedAt: now - DAY, dueAt: now - DAY + 600000, lastRating: 'again' });
    assert.equal(core.isNew(forgot), false); assert.ok(forgot.s >= 0.3);
    assert.equal(core.isNew(core.fromSM2({})), true, 'nunca revisado continua novo');
    assert.deepEqual(core.fromSM2(s), s, 'já migrado não muda');
    const next = core.review(s, 'good', s.dueAt);
    assert.ok(next.intervalDays > 15);
});

const subjects = () => [
    { id: 1, subject: 'Biologia', topicos: [{ id: 'b1', nome: 'Citologia' }, { id: 'b2', nome: 'Genética' }] },
    { id: 2, subject: 'Química', topicos: [{ id: 'q1', nome: 'Estequiometria' }, { id: 'q2', nome: 'Genética' }] }
];
function oldData() {
    return { cycleItems: subjects(), flashcards: {
        decks: [
            { id: 'd1', name: 'Organelas', subjectId: 1, topic: 'Citologia' },
            { id: 'd2', name: 'Erros de Estequiometria', subjectId: 2, topic: 'Estequiometria' },
            { id: 'd3', name: 'Química · Estequiometria', subjectIds: ['2'] },
            { id: 'd4', name: 'Coisas soltas', subjectId: 1, topic: 'Aula 3' },
            { id: 'd5', name: 'Velho', subjectId: 1, topic: 'Citologia' }
        ],
        cards: [{ id: 'c1', deckId: 'd1', front: 'Função do ribossomo?', back: 'Proteínas' }, { id: 'c2', deckId: 'd2', front: 'Mol?', back: '6e23' },
            { id: 'c3', deckId: 'd3', front: 'Coeficiente?', back: 'Proporção' }, { id: 'c4', deckId: 'd4', front: 'Pergunta solta?', back: 'Sim' },
            { id: 'c5', deckId: 'd5', front: 'Lixo?', back: 'Sim' }, { id: 'c6', deckId: 'sumiu', front: 'Sem deck?', back: 'Ok' }],
        states: { c1: { ease: 2.5, repetitions: 2, intervalDays: 6, lastReviewedAt: now - 6 * DAY, dueAt: now }, c2: {} },
        reviews: [{ id: 'r1', cardId: 'c1', at: now - 6 * DAY, rating: 'good' }],
        trash: [{ deck: { id: 'd5', name: 'Velho' }, deletedAt: now }] } };
}

test('migração leva cada cartão ao baralho do conteúdo pelo nome; o resto vai para o Baralho livre', () => {
    const data = oldData(); core.ensure(data); const before = structuredClone(data.flashcards);
    const result = core.migrate(data, now);
    assert.deepEqual(result.backup, before, 'cópia de antes, para desfazer');
    const deckOf = id => data.flashcards.cards.find(card => card.id === id).deckId;
    assert.equal(deckOf('c1'), 't:b1'); assert.equal(deckOf('c2'), 't:q1'); assert.equal(deckOf('c3'), 't:q1');
    assert.equal(deckOf('c4'), core.FREE); assert.equal(data.flashcards.cards.find(card => card.id === 'c4').oldDeck, 'Coisas soltas');
    assert.equal(deckOf('c6'), core.FREE, 'deck que não existe: Baralho livre');
    assert.equal(deckOf('c5'), 'd5', 'deck da lixeira continua na lixeira');
    assert.equal(data.flashcards.cards.length, 6, 'nenhum cartão perdido');
    assert.equal(data.flashcards.reviews.length, 1, 'histórico intacto');
    assert.equal(data.flashcards.states.c1.s, 6);
    assert.equal(data.flashcards.version, 2);
    assert.equal(core.migrate(data, now), null, 'roda uma vez só');
    assert.equal(core.queue(data, { now }).items.some(row => row.card.id === 'c5'), false);
    assert.ok(core.canUndo({ at: now, data: before }, now + 6 * DAY));
    assert.equal(core.canUndo({ at: now, data: before }, now + 8 * DAY), false, 'desfazer vale 7 dias');
});

test('nome que bate em duas matérias sem matéria no deck vai para o Baralho livre', () => {
    const data = { cycleItems: subjects(), flashcards: { decks: [{ id: 'd', name: 'Genética' }], cards: [{ id: 'c', deckId: 'd', front: 'DNA?', back: 'Ácido' }], states: {}, reviews: [] } };
    core.migrate(data, now);
    assert.equal(data.flashcards.cards[0].deckId, core.FREE);
});

test('baralhos automáticos: um por conteúdo, mais o Baralho livre', () => {
    const list = core.decks({ cycleItems: subjects() });
    assert.deepEqual(list.map(deck => deck.id), ['t:b1', 't:b2', 't:q1', 't:q2', 'livre']);
    assert.equal(list[2].subjectId, '2'); assert.equal(list[2].name, 'Estequiometria');
    const data = { cycleItems: [subjects()[0]], flashcards: { version: 2, cards: [{ id: 'x', deckId: 't:q1', front: 'a?', back: 'b' }], states: {}, reviews: [] } };
    assert.equal(core.deckOf(data, data.flashcards.cards[0]).id, core.FREE, 'conteúdo apagado: o cartão não some');
});

test('limite de novos por dia; vencidos sem limite, mas sessão de limpeza acima de 60', () => {
    const cards = [], states = {};
    for (let i = 0; i < 30; i++) cards.push({ id: `n${i}`, deckId: 't:b1', front: `n${i}?`, back: 'x', createdAt: i });
    const data = { cycleItems: subjects(), flashcards: { version: 2, cards, states, reviews: [] } };
    let q = core.queue(data, { now });
    assert.equal(q.fresh, 5); assert.equal(q.newWaiting, 30);
    for (let i = 0; i < 5; i++) states[`n${i}`] = core.review({}, 'good', now - 1000);
    q = core.queue(data, { now });
    assert.equal(q.fresh, 0, '5 novos já vistos hoje contam no limite');
    data.flashcards.config = { newPerDay: 15 };
    assert.equal(core.queue(data, { now }).fresh, 0, 'o limite antigo salvo (15) também passa a 5');
    data.flashcards.config = { newPerDay: 15, limite: true };
    assert.equal(core.queue(data, { now }).fresh, 10, 'mais de 5 só se você escolher nos Ajustes');
    data.flashcards.config = { newPerDay: 3 };
    assert.equal(core.queue(data, { now }).fresh, 0);
    for (let i = 0; i < 70; i++) { cards.push({ id: `v${i}`, deckId: 't:q1', front: `v${i}?`, back: 'x' }); states[`v${i}`] = { ...core.review({}, 'good', now - 10 * DAY), dueAt: now - i * 1000 }; }
    q = core.queue(data, { now });
    assert.equal(q.due, 70); assert.equal(q.cleanup, true);
    assert.equal(q.items.filter(row => row.card.id.startsWith('v')).length, 60);
    assert.equal(core.queue(data, { now, deckIds: ['t:b1'] }).due, 0);
});

test('sessão intercalada: nunca muitos seguidos da mesma matéria', () => {
    const list = [...Array(20).fill('bio'), ...Array(5).fill('qui'), ...Array(5).fill('fis')].map((s, i) => ({ s, i }));
    const out = core.interleave(list, item => item.s);
    assert.equal(out.length, 30);
    assert.deepEqual(out.slice(0, 6).map(item => item.s), ['bio', 'qui', 'fis', 'bio', 'qui', 'fis']);
    let run = 1, worst = 1;
    for (let i = 1; i < 15; i++) { run = out[i].s === out[i - 1].s ? run + 1 : 1; worst = Math.max(worst, run); }
    assert.equal(worst, 1);
});

test('estatística do baralho e contato para a Memória', () => {
    const data = { cycleItems: subjects(), flashcards: { version: 2, cards: [
        { id: 'a', deckId: 't:b1', front: 'a?', back: 'x' }, { id: 'b', deckId: 't:b1', front: 'b?', back: 'x' }, { id: 'c', deckId: 't:b1', front: 'c?', back: 'x' }],
        states: { b: { ...core.review({}, 'good', now - 3 * DAY), dueAt: now - 1 }, c: { ...core.review({}, 'good', now), dueAt: now + 2.5 * DAY } },
        reviews: [{ cardId: 'b', at: now - 3 * DAY, rating: 'good' }, { cardId: 'c', at: now, rating: 'again' }] } };
    const stats = core.deckStats(data, 't:b1', now);
    assert.equal(stats.total, 3); assert.equal(stats.new, 1); assert.equal(stats.due, 1);
    assert.equal(stats.week.reduce((a, b) => a + b, 0), 2);
    assert.deepEqual(core.contacts(data), { b1: now - 3 * DAY }, 'só acerto conta');
});

test('tela nova: arquivos publicados e sem os diálogos antigos de deck manual', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const ui = await readFile(new URL('../flashcards.js', import.meta.url), 'utf8');
    assert.match(html, /id="flashcards"/); assert.match(html, /flashcards-core\.js/); assert.match(html, /flashcards\.css/);
    assert.doesNotMatch(html, /Novo deck/);
    assert.match(ui, /Estudar agora/); assert.match(ui, /Desfazer migração/); assert.match(ui, /Responder escrevendo/);
});
