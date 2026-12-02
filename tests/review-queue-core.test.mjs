import test from 'node:test';
import assert from 'node:assert/strict';
import '../review-queue-core.js';
import '../review-trail-core.js';
import '../study-totals-core.js';
const C = globalThis.KingReviewQueueCore, T = globalThis.KingReviewTrailCore, S = globalThis.KingStudyTotals;

test('intervalos: 7 → 18 → 45 → 112, esforço, esqueci e dominado', () => {
    assert.deepEqual([7, 18, 45].map(days => C.next(days, 'facil').interval), [18, 45, 112]);
    assert.equal(C.next(45, 'esqueci').interval, 3);
    assert.equal(C.next(7, 'esforco').interval, 8);
    assert.equal(C.next(1, 'esforco').interval, 3);
    assert.equal(C.next(112, 'facil', ['facil']).mastered, true);
    assert.equal(C.next(112, 'facil', ['esforco']).mastered, false);
    assert.equal(C.next(45, 'facil', ['facil']).mastered, false);
    assert.throws(() => C.next(7, 'x'));
});

test('limite entre 3 e 12; fila corta no limite e ordena por atraso, peso e desempenho', () => {
    assert.deepEqual([1, 99, undefined].map(C.limit), [3, 12, 6]);
    const e = (key, due, weight = 0, performance = .5) => ({ key, due, weight, performance });
    const list = [e('d', '2026-12-02'), e('c', '2026-12-02', 1, .9), e('b', '2026-12-02', 1, .2), e('a', '2026-11-30'), e('z', '2026-12-05')];
    const q = C.build(list, { today: '2026-12-02', dayLimit: 3, doneToday: 0 });
    assert.deepEqual(q.today.map(x => x.key), ['a', 'b', 'c']);
    assert.deepEqual(q.overflow.map(x => x.key), ['d']);
    assert.equal(q.overdue, 1);
    assert.equal(C.build(list, { today: '2026-12-02', dayLimit: 3, doneToday: 3 }).today.length, 0);
    assert.equal(C.forecast(list, { today: '2026-12-02', dayLimit: 3 })[1].count, 1);
});

test('nivelamento vai ao vizinho mais vazio e nunca antes de amanhã', () => {
    assert.equal(C.level('2026-12-10', {}, 6, '2026-12-02'), '2026-12-10');
    assert.equal(C.level('2026-12-10', { '2026-12-10': 6, '2026-12-09': 4, '2026-12-11': 2 }, 6, '2026-12-02'), '2026-12-11');
    assert.equal(C.level('2026-12-03', { '2026-12-03': 6 }, 6, '2026-12-02'), '2026-12-04');
    assert.equal(C.level('2026-12-10', { '2026-12-10': 6, '2026-12-09': 8, '2026-12-11': 8 }, 6, '2026-12-02'), '2026-12-10');
});

test('alerta só depois de 3 dias seguidos acima do dobro', () => {
    let days = [];
    for (const [day, alert] of [['2026-12-01', false], ['2026-12-02', false], ['2026-12-03', true]]) {
        const r = C.backlog(days, day, 13, 6);
        days = r.days;
        assert.equal(r.alert, alert);
    }
    assert.deepEqual(C.backlog(days, '2026-12-04', 12, 6), { days: [], alert: false });
});

test('trilha adaptativa passa da última etapa fixa e encerra ao dominar', () => {
    const topic = {};
    T.start(topic, [1, 7], '2026-12-01');
    T.adapt(topic, { date: '2026-12-09', interval: 7, today: '2026-12-02' });
    T.adapt(topic, { weak: true, date: '2026-12-12', interval: 3, today: '2026-12-09' });
    assert.equal(T.active(topic).dataPrevista, '2026-12-12');
    T.adapt(topic, { date: '2026-12-20', interval: 8, today: '2026-12-12' });
    assert.equal(T.active(topic).numero, 3);
    T.adapt(topic, { mastered: true, today: '2026-12-20' });
    assert.equal(T.active(topic), null);
});

test('totais saem só das sessões que existem', () => {
    const now = new Date(2026, 11, 2, 12);
    const bad = { seconds: 300, date: now, subjectKey: 'm' }, good = { seconds: 3300, date: now, subjectKey: 'm' };
    assert.equal(S.compute([bad, good], now).total, 3600);
    const r = S.compute([good], now);
    assert.equal(r.total, 3300);
    assert.equal(r.week[2], 3300);
    assert.equal(r.subjects.m, 3300);
    assert.equal(S.compute([{ seconds: 60, date: new Date(2026, 10, 2) }], now).week.reduce((a, b) => a + b), 0);
});
